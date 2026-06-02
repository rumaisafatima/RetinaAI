from fastapi import APIRouter, HTTPException, Depends, Query
from datetime import datetime
from typing import List, Optional
from bson import ObjectId

from app.core.database import patients_col, scans_col
from app.core.security import get_current_user, require_roles
from app.schemas.patient import PatientCreate, PatientUpdate, PatientOut

router = APIRouter(prefix="/api/patients", tags=["Patients"])

DR_LABELS = ["No DR", "Mild DR", "Moderate DR", "Severe DR", "Proliferative DR"]
RISK_PCT  = [3, 18, 42, 68, 93]

# Roles that can read patients
READ_ROLES  = ("ophthalmologist", "optometrist", "technician", "researcher")
# Roles that can create / edit / delete patients
WRITE_ROLES = ("ophthalmologist", "optometrist")


async def _enrich(doc: dict) -> PatientOut:
    """Attach latest scan metadata to patient record."""
    pid    = str(doc["_id"])
    latest = await scans_col().find_one(
        {"patient_id": pid, "hospital_id": doc.get("hospital_id")},
        sort=[("created_at", -1)],
    )
    scan_count = await scans_col().count_documents({"patient_id": pid, "hospital_id": doc.get("hospital_id")})

    return PatientOut(
        id=pid,
        name=doc["name"],
        age=doc["age"],
        gender=doc.get("gender", ""),
        blood_pressure=doc.get("blood_pressure"),
        blood_sugar=doc.get("blood_sugar"),
        notes=doc.get("notes"),
        doctor=doc.get("doctor"),
        next_scheduled=doc.get("next_scheduled"),
        hospital_id=doc.get("hospital_id", ""),
        created_by=doc["created_by"],
        created_at=doc["created_at"],
        updated_at=doc["updated_at"],
        latest_dr_level=latest["dr_level"]            if latest else None,
        latest_dr_label=latest["dr_label"]            if latest else None,
        latest_risk_pct=latest["blindness_risk_pct"]  if latest else None,
        scan_count=scan_count,
    )


# ── GET /api/patients ──────────────────────────────────────────────────────
@router.get("", response_model=List[PatientOut])
async def list_patients(
    q:        Optional[str] = Query(None, description="Search by name"),
    dr_level: Optional[int] = Query(None, ge=0, le=4),
    skip:     int = 0,
    limit:    int = 100,
    current_user=Depends(require_roles(*READ_ROLES)),
):
    query: dict = {"hospital_id": str(current_user["hospital_id"])}
    if q:
        query["name"] = {"$regex": q, "$options": "i"}

    cursor  = patients_col().find(query).sort("created_at", -1).skip(skip).limit(limit)
    docs    = await cursor.to_list(length=limit)
    results = [await _enrich(d) for d in docs]

    if dr_level is not None:
        results = [r for r in results if r.latest_dr_level == dr_level]

    return results


# ── POST /api/patients ─────────────────────────────────────────────────────
@router.post("", response_model=PatientOut, status_code=201)
async def create_patient(
    body: PatientCreate,
    current_user=Depends(require_roles(*WRITE_ROLES)),
):
    doc = {
        **body.model_dump(),
        "hospital_id": str(current_user["hospital_id"]),
        "created_by":  str(current_user["_id"]),
        "created_at":  datetime.utcnow(),
        "updated_at":  datetime.utcnow(),
    }
    result  = await patients_col().insert_one(doc)
    doc["_id"] = result.inserted_id
    return await _enrich(doc)


# ── GET /api/patients/{id} ─────────────────────────────────────────────────
@router.get("/{patient_id}", response_model=PatientOut)
async def get_patient(
    patient_id: str,
    current_user=Depends(require_roles(*READ_ROLES)),
):
    try:
        oid = ObjectId(patient_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid patient ID")

    doc = await patients_col().find_one({
        "_id":         oid,
        "hospital_id": str(current_user["hospital_id"]),
    })
    if not doc:
        raise HTTPException(status_code=404, detail="Patient not found")
    return await _enrich(doc)


# ── PATCH /api/patients/{id} ───────────────────────────────────────────────
@router.patch("/{patient_id}", response_model=PatientOut)
async def update_patient(
    patient_id: str,
    body: PatientUpdate,
    current_user=Depends(require_roles(*WRITE_ROLES)),
):
    try:
        oid = ObjectId(patient_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid patient ID")

    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    updates["updated_at"] = datetime.utcnow()

    result = await patients_col().update_one(
        {"_id": oid, "hospital_id": str(current_user["hospital_id"])},
        {"$set": updates},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Patient not found")

    doc = await patients_col().find_one({"_id": oid, "hospital_id": str(current_user["hospital_id"])})
    return await _enrich(doc)


# ── DELETE /api/patients/{id} ──────────────────────────────────────────────
@router.delete("/{patient_id}", status_code=204)
async def delete_patient(
    patient_id: str,
    current_user=Depends(require_roles(*WRITE_ROLES)),
):
    try:
        oid = ObjectId(patient_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid patient ID")

    result = await patients_col().delete_one({
        "_id":         oid,
        "hospital_id": str(current_user["hospital_id"]),
    })
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Patient not found")

    # Cascade: remove all scans and associated assets (GridFS & local disk files) for this patient
    from app.core.database import get_gridfs
    from app.core.config import get_settings
    from pathlib import Path
    
    scans = await scans_col().find({"patient_id": patient_id, "hospital_id": str(current_user["hospital_id"])}).to_list(length=5000)
    gfs = get_gridfs()
    up = Path(get_settings().UPLOAD_DIR)
    
    for scan in scans:
        # Delete GridFS images
        for gfs_key in ["gridfs_image_id", "gridfs_heatmap_id"]:
            if scan.get(gfs_key):
                try:
                    await gfs.delete(ObjectId(scan[gfs_key]))
                except Exception:
                    pass
        # Delete local files (backward compatibility)
        for key, sub in [("original_image_path", ""), ("heatmap_image_path", "heatmaps/")]:
            if scan.get(key):
                p = up / sub / scan[key]
                if p.exists():
                    p.unlink(missing_ok=True)

    await scans_col().delete_many({"patient_id": patient_id, "hospital_id": str(current_user["hospital_id"])})
