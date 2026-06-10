"""
RetinaAI — Reports Router
──────────────────────────
GET /api/reports          all scans for the hospital (paginated, filterable)
GET /api/reports/archive  scans older than 30 days
GET /api/reports/export   download all scans as CSV
"""
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from datetime import datetime, timedelta
from bson import ObjectId
import io, csv

from app.core.security import get_current_user, require_roles
from app.core.database import scans_col, patients_col, users_col

router = APIRouter(prefix="/api/reports", tags=["Reports"])

CLINICAL_ROLES = ("ophthalmologist", "optometrist", "technician", "researcher")

DR_LABELS = ["No DR", "Mild DR", "Moderate DR", "Severe DR", "Proliferative DR"]


async def _enrich_scans(docs: list, hospital_id: str) -> list:
    """Join patient name and clinician name onto scan records."""
    # Collect unique IDs
    pat_ids  = list({d["patient_id"] for d in docs})
    user_ids = list({d.get("performed_by","") for d in docs if d.get("performed_by")})

    # Batch-fetch patients
    pat_map = {}
    if pat_ids:
        cursor = patients_col().find({
            "_id": {"$in": [ObjectId(i) for i in pat_ids if ObjectId.is_valid(i)]},
            "hospital_id": hospital_id,
        })
        async for p in cursor:
            pat_map[str(p["_id"])] = p.get("name", "—")

    # Batch-fetch clinicians
    user_map = {}
    if user_ids:
        cursor = users_col().find({
            "_id": {"$in": [ObjectId(i) for i in user_ids if ObjectId.is_valid(i)]},
            "hospital_id": hospital_id,
        })
        async for u in cursor:
            user_map[str(u["_id"])] = u.get("name", "—")

    enriched = []
    for d in docs:
        enriched.append({
            "id":                 str(d["_id"]),
            "patient_id":         d["patient_id"],
            "patient_name":       pat_map.get(d["patient_id"], "Unknown"),
            "clinician_name":     user_map.get(d.get("performed_by",""), "—"),
            "hospital_id":        d.get("hospital_id",""),
            "dr_level":           d["dr_level"],
            "dr_label":           d.get("dr_label", DR_LABELS[d["dr_level"]]),
            "confidence":         d.get("confidence", 0),
            "blindness_risk_pct": d.get("blindness_risk_pct", 0),
            "risk_label":         d.get("risk_label", "—"),
            "findings":           d.get("findings", ""),
            "recommendation":     d.get("recommendation", ""),
            "lesions":            d.get("lesions", []),
            "image_quality":      d.get("image_quality", "—"),
            "classifier":         d.get("classifier", "—"),
            "heatmap_available":  bool(d.get("heatmap_image_path")),
            "created_at":         d["created_at"].isoformat(),
        })
    return enriched


@router.get("")
async def get_reports(
    page:     int = Query(1,  ge=1),
    limit:    int = Query(20, ge=1, le=100),
    dr_level: str = Query("all"),
    search:   str = Query(""),
    current_user=Depends(require_roles(*CLINICAL_ROLES)),
):
    hospital_id = str(current_user["hospital_id"])
    query: dict = {"hospital_id": hospital_id}

    if dr_level != "all":
        try:
            query["dr_level"] = int(dr_level)
        except ValueError:
            pass

    if search:
        # Fetch matching patients in same hospital
        pat_cursor = patients_col().find({
            "hospital_id": hospital_id,
            "name": {"$regex": search, "$options": "i"}
        })
        matching_pat_ids = [str(p["_id"]) async for p in pat_cursor]

        # Fetch matching clinicians in same hospital
        clin_cursor = users_col().find({
            "hospital_id": hospital_id,
            "name": {"$regex": search, "$options": "i"}
        })
        matching_clin_ids = [str(u["_id"]) async for u in clin_cursor]

        query["$or"] = [
            {"patient_id": {"$in": matching_pat_ids}},
            {"performed_by": {"$in": matching_clin_ids}}
        ]

    total  = await scans_col().count_documents(query)
    skip   = (page - 1) * limit
    cursor = scans_col().find(query).sort("created_at", -1).skip(skip).limit(limit)
    docs   = await cursor.to_list(length=limit)

    enriched = await _enrich_scans(docs, hospital_id)

    return {"total": total, "page": page, "limit": limit, "scans": enriched}


@router.get("/archive")
async def get_archive(
    page:  int = Query(1,  ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user=Depends(require_roles(*CLINICAL_ROLES)),
):
    """Scans older than 30 days."""
    hospital_id  = str(current_user["hospital_id"])
    cutoff       = datetime.utcnow() - timedelta(days=30)
    query        = {"hospital_id": hospital_id, "created_at": {"$lt": cutoff}}

    total  = await scans_col().count_documents(query)
    skip   = (page - 1) * limit
    cursor = scans_col().find(query).sort("created_at", -1).skip(skip).limit(limit)
    docs   = await cursor.to_list(length=limit)
    enriched = await _enrich_scans(docs, hospital_id)

    return {"total": total, "page": page, "limit": limit, "scans": enriched}


@router.get("/export")
async def export_csv(
    current_user=Depends(require_roles(*CLINICAL_ROLES)),
):
    """Download all hospital scans as a CSV file."""
    hospital_id = str(current_user["hospital_id"])
    cursor = scans_col().find({"hospital_id": hospital_id}).sort("created_at", -1)
    docs   = await cursor.to_list(length=5000)
    enriched = await _enrich_scans(docs, hospital_id)

    output = io.StringIO()
    fieldnames = [
        "id","patient_name","clinician_name","dr_level","dr_label",
        "confidence","blindness_risk_pct","risk_label",
        "findings","recommendation","lesions","image_quality","classifier","created_at",
    ]
    writer = csv.DictWriter(output, fieldnames=fieldnames, extrasaction="ignore")
    writer.writeheader()
    for r in enriched:
        writer.writerow({
            **r,
            "lesions":    "; ".join(r.get("lesions") or []),
            "confidence": f"{r.get('confidence', 0)*100:.1f}%",
        })

    output.seek(0)
    filename = f"RetinaAI_Reports_{datetime.utcnow().strftime('%Y%m%d')}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
