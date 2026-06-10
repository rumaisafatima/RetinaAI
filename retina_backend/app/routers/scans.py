import uuid
import shutil
import io
import logging
from pathlib import Path
from typing import List, Optional

from fastapi import (
    APIRouter, HTTPException, Depends,
    UploadFile, File, Form, Body,
)
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, EmailStr
from bson import ObjectId
from datetime import datetime, timedelta

from app.core.database import scans_col, patients_col, users_col, get_db, get_gridfs
from app.core.config import get_settings
from app.core.security import get_current_user, require_roles
from app.schemas.scan import ScanOut
from app.services.dr_classifier import DRClassifier
from app.services.email_service import send_email, scan_result_html, referral_html
from app.routers.notifications import (
    create_scan_notifications,
    create_low_confidence_notification,
    create_stage_worsened_notification,
)

logger = logging.getLogger(__name__)

router   = APIRouter(prefix="/api/scans", tags=["Scans"])
settings = get_settings()

ALLOWED_MIME = {"image/jpeg", "image/png", "image/tiff", "image/bmp"}

# Roles allowed to view scans
READ_ROLES = ("ophthalmologist", "optometrist", "technician", "researcher")
# Roles allowed to perform scans
SCAN_ROLES = ("ophthalmologist", "optometrist", "technician")

# Module-level singleton
_classifier: DRClassifier = None


def get_classifier() -> DRClassifier:
    global _classifier
    if _classifier is None:
        _classifier = DRClassifier(
            model_path=settings.MODEL_PATH,
            num_classes=settings.MODEL_NUM_CLASSES,
            upload_dir=settings.UPLOAD_DIR,
        )
    return _classifier


def _scan_to_out(doc: dict, base_url: str = "") -> ScanOut:
    # Support both GridFS (gridfs_image_id) and legacy local path
    if doc.get("gridfs_image_id"):
        orig_url = f"{base_url}/api/scans/gridfs/{doc['gridfs_image_id']}"
    else:
        orig_url = f"{base_url}/api/scans/image/{doc['original_image_path']}"

    if doc.get("gridfs_heatmap_id"):
        heat_url = f"{base_url}/api/scans/gridfs/{doc['gridfs_heatmap_id']}"
    elif doc.get("heatmap_image_path"):
        heat_url = f"{base_url}/api/scans/image/heatmaps/{doc['heatmap_image_path']}"
    else:
        heat_url = None
    return ScanOut(
        id=str(doc["_id"]),
        patient_id=doc["patient_id"],
        performed_by=doc.get("performed_by", doc.get("created_by", "")),
        hospital_id=doc.get("hospital_id", ""),
        original_image_url=orig_url,
        heatmap_image_url=heat_url,
        dr_level=doc["dr_level"],
        dr_label=doc["dr_label"],
        confidence=doc["confidence"],
        confidences=doc.get("confidences", []),
        findings=doc.get("findings"),
        recommendation=doc.get("recommendation"),
        lesions=doc.get("lesions", []),
        image_quality=doc.get("image_quality"),
        blindness_risk_pct=doc["blindness_risk_pct"],
        risk_label=doc["risk_label"],
        classifier=doc.get("classifier", "pytorch"),
        created_at=doc["created_at"],
        validated=doc.get("validated", False),
        validated_by_name=doc.get("validated_by_name"),
        validated_at=doc.get("validated_at"),
        validated_license=doc.get("validated_license"),
        validated_hospital=doc.get("validated_hospital"),
    )


# ── POST /api/scans/analyze ────────────────────────────────────────────────
@router.post("/analyze", response_model=ScanOut, status_code=201)
async def analyze_scan(
    patient_id: str = Form(...),
    file: UploadFile = File(...),
    current_user=Depends(require_roles(*SCAN_ROLES)),
):
    # Validate MIME type
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(400, "Only JPEG, PNG, TIFF, BMP images are accepted")

    # Validate patient belongs to same hospital
    try:
        p_oid = ObjectId(patient_id)
    except Exception:
        raise HTTPException(400, "Invalid patient ID")

    patient = await patients_col().find_one({
        "_id":         p_oid,
        "hospital_id": str(current_user["hospital_id"]),
    })
    if not patient:
        raise HTTPException(404, "Patient not found or does not belong to your hospital")

    # Save image to local temp path for classifier, then upload to GridFS
    ext       = Path(file.filename).suffix or ".jpg"
    filename  = f"{uuid.uuid4().hex}{ext}"
    save_dir  = Path(settings.UPLOAD_DIR)
    save_dir.mkdir(parents=True, exist_ok=True)
    save_path = save_dir / filename

    image_bytes = await file.read()
    with save_path.open("wb") as f_out:
        f_out.write(image_bytes)

    heatmap_filename = None
    try:
        # Classify
        clf    = get_classifier()
        result = await clf.classify(str(save_path), settings.ANTHROPIC_API_KEY)

        # Upload original image to GridFS (MongoDB Atlas)
        gfs = get_gridfs()
        gridfs_image_id = await gfs.upload_from_stream(
            filename,
            image_bytes,
            metadata={"patient_id": patient_id, "type": "original", "content_type": file.content_type or "image/jpeg"},
        )

        # Upload heatmap to GridFS if it exists
        gridfs_heatmap_id = None
        heatmap_filename  = result.get("heatmap_filename")
        if heatmap_filename:
            heatmap_path = Path(settings.UPLOAD_DIR) / "heatmaps" / heatmap_filename
            if heatmap_path.exists():
                ext = Path(heatmap_filename).suffix.lower()
                heatmap_content_type = {
                    ".jpg":  "image/jpeg",
                    ".jpeg": "image/jpeg",
                    ".png":  "image/png",
                    ".bmp":  "image/bmp",
                    ".tiff": "image/tiff",
                }.get(ext, "image/jpeg")
                with heatmap_path.open("rb") as hf:
                    gridfs_heatmap_id = await gfs.upload_from_stream(
                        heatmap_filename,
                        hf.read(),
                        metadata={"patient_id": patient_id, "type": "heatmap", "content_type": heatmap_content_type},
                    )
    finally:
        # ── Clean up local temp files under all conditions (success or error) ──
        try:
            save_path.unlink(missing_ok=True)
        except Exception:
            pass
        if heatmap_filename:
            try:
                (Path(settings.UPLOAD_DIR) / "heatmaps" / heatmap_filename).unlink(missing_ok=True)
            except Exception:
                pass

    # Persist
    doc = {
        "patient_id":          patient_id,
        "hospital_id":         str(current_user["hospital_id"]),
        "performed_by":        str(current_user["_id"]),
        "original_image_path": filename,           # kept for backward compat
        "heatmap_image_path":  heatmap_filename,   # kept for backward compat
        "gridfs_image_id":     str(gridfs_image_id),
        "gridfs_heatmap_id":   str(gridfs_heatmap_id) if gridfs_heatmap_id else None,
        "dr_level":            result["dr_level"],
        "dr_label":            result["dr_label"],
        "confidence":          result["confidence"],
        "confidences":         result["confidences"],
        "findings":            result.get("findings"),
        "recommendation":      result.get("recommendation"),
        "lesions":             result.get("lesions", []),
        "image_quality":       result.get("image_quality"),
        "blindness_risk_pct":  result["blindness_risk_pct"],
        "risk_label":          result["risk_label"],
        "classifier":          result["classifier"],
        "created_at":          datetime.utcnow(),
    }
    inserted   = await scans_col().insert_one(doc)
    doc["_id"] = inserted.inserted_id
    scan_id    = str(inserted.inserted_id)

    # Auto-set next_scheduled on patient based on DR level (clinical guidelines)
    FOLLOWUP_DAYS = { 0: 365, 1: 180, 2: 90, 3: 28, 4: 7 }
    follow_days   = FOLLOWUP_DAYS.get(result["dr_level"], 180)
    next_date     = (datetime.utcnow() + timedelta(days=follow_days)).strftime("%Y-%m-%d")
    try:
        await patients_col().update_one(
            {"_id": ObjectId(patient_id)},
            {"$set": {"next_scheduled": next_date, "updated_at": datetime.utcnow()}},
        )
    except Exception:
        pass  # non-critical

    # Auto-create notifications based on DR severity
    try:
        db = get_db()
        patient_name      = patient.get("name", "Unknown")
        performing_uid    = str(current_user["_id"])
        hospital_id_str   = str(current_user["hospital_id"])

        # Read user preferences — respect Clinical Alerts toggle and Sensitivity threshold
        prefs             = current_user.get("preferences") or {}
        alerts_enabled    = prefs.get("alerts", True)          # Clinical Alerts toggle
        sensitivity       = prefs.get("sensitivity", 65)       # 0–100 slider value
        low_conf_threshold = sensitivity / 100.0               # e.g. 65 → 0.65

        if alerts_enabled:
            await create_scan_notifications(
                db=db,
                scan_id=scan_id,
                patient_id=patient_id,
                patient_name=patient_name,
                dr_level=result["dr_level"],
                hospital_id=hospital_id_str,
                performing_user_id=performing_uid,
                performing_user_name=current_user.get("name", "Clinician"),
            )

        # 🟡 Low confidence — threshold driven by AI Detection Sensitivity setting
        if result["confidence"] < low_conf_threshold:
            await create_low_confidence_notification(
                db=db,
                scan_id=scan_id,
                patient_id=patient_id,
                patient_name=patient_name,
                confidence=result["confidence"],
                hospital_id=hospital_id_str,
                performing_user_id=performing_uid,
            )

        # 📈 DR stage worsened — compare to patient's most recent previous scan (always fires regardless of alerts toggle — clinical safety)
        prev_scan = await scans_col().find_one(
            {"patient_id": patient_id, "_id": {"$ne": inserted.inserted_id}},
            sort=[("created_at", -1)],
        )
        if prev_scan and result["dr_level"] > prev_scan.get("dr_level", 0):
            await create_stage_worsened_notification(
                db=db,
                scan_id=scan_id,
                patient_id=patient_id,
                patient_name=patient_name,
                prev_level=prev_scan["dr_level"],
                new_level=result["dr_level"],
                hospital_id=hospital_id_str,
                performing_user_id=performing_uid,
            )

    except Exception as e:
        logger.warning(f"Notification creation failed (non-fatal): {e}")

    return _scan_to_out(doc)


# ── GET /api/scans/patient/{patient_id} ───────────────────────────────────
@router.get("/patient/{patient_id}", response_model=List[ScanOut])
async def get_patient_scans(
    patient_id: str,
    current_user=Depends(require_roles(*READ_ROLES)),
):
    # Confirm patient is in the same hospital
    try:
        p_oid = ObjectId(patient_id)
    except Exception:
        raise HTTPException(400, "Invalid patient ID")

    patient = await patients_col().find_one({
        "_id":         p_oid,
        "hospital_id": str(current_user["hospital_id"]),
    })
    if not patient:
        raise HTTPException(404, "Patient not found")

    cursor = scans_col().find({
        "patient_id": patient_id,
        "hospital_id": str(current_user["hospital_id"]),
    }).sort("created_at", -1)
    docs   = await cursor.to_list(length=200)
    return [_scan_to_out(d) for d in docs]


# ── GET /api/scans/{scan_id} ───────────────────────────────────────────────
@router.get("/{scan_id}", response_model=ScanOut)
async def get_scan(
    scan_id: str,
    current_user=Depends(require_roles(*READ_ROLES)),
):
    try:
        s_oid = ObjectId(scan_id)
    except Exception:
        raise HTTPException(400, "Invalid scan ID")

    doc = await scans_col().find_one({
        "_id":         s_oid,
        "hospital_id": str(current_user["hospital_id"]),
    })
    if not doc:
        raise HTTPException(404, "Scan not found")
    return _scan_to_out(doc)


# ── DELETE /api/scans/{scan_id} ────────────────────────────────────────────
@router.delete("/{scan_id}", status_code=204)
async def delete_scan(
    scan_id: str,
    current_user=Depends(require_roles(*SCAN_ROLES)),
):
    try:
        s_oid = ObjectId(scan_id)
    except Exception:
        raise HTTPException(400, "Invalid scan ID")

    doc = await scans_col().find_one({
        "_id":         s_oid,
        "hospital_id": str(current_user["hospital_id"]),
    })
    if not doc:
        raise HTTPException(404, "Scan not found")

    # Remove GridFS images
    gfs = get_gridfs()
    for gfs_key in ["gridfs_image_id", "gridfs_heatmap_id"]:
        if doc.get(gfs_key):
            try:
                await gfs.delete(ObjectId(doc[gfs_key]))
            except Exception:
                pass

    # Remove legacy local image files (backward compat)
    up = Path(settings.UPLOAD_DIR)
    for key, sub in [("original_image_path", ""), ("heatmap_image_path", "heatmaps/")]:
        if doc.get(key):
            p = up / sub / doc[key]
            if p.exists():
                p.unlink(missing_ok=True)

    await scans_col().delete_one({"_id": s_oid})


# ── Static image routes ────────────────────────────────────────────────────
@router.get("/image/{filename}")
async def serve_image(
    filename: str,
    current_user=Depends(require_roles(*READ_ROLES)),
):
    upload_dir = Path(settings.UPLOAD_DIR).resolve()
    path = (upload_dir / filename).resolve()
    
    # Path traversal protection
    if not path.is_relative_to(upload_dir):
        raise HTTPException(403, "Access denied")
        
    if not path.exists() or not path.is_file():
        raise HTTPException(404, "Image not found")
    return FileResponse(str(path))


@router.get("/image/heatmaps/{filename}")
async def serve_heatmap(
    filename: str,
    current_user=Depends(require_roles(*READ_ROLES)),
):
    heatmap_dir = (Path(settings.UPLOAD_DIR) / "heatmaps").resolve()
    path = (heatmap_dir / filename).resolve()
    
    # Path traversal protection
    if not path.is_relative_to(heatmap_dir):
        raise HTTPException(403, "Access denied")
        
    if not path.exists() or not path.is_file():
        raise HTTPException(404, "Heatmap not found")
    return FileResponse(str(path))


# ── GridFS image serving ───────────────────────────────────────────────────
@router.get("/gridfs/{file_id}")
async def serve_gridfs_image(
    file_id: str,
    current_user=Depends(require_roles(*READ_ROLES)),
):
    """Serve an image stored in MongoDB GridFS (Atlas)."""
    try:
        oid = ObjectId(file_id)
    except Exception:
        raise HTTPException(400, "Invalid file ID")
    try:
        gfs    = get_gridfs()
        stream = await gfs.open_download_stream(oid)
        
        # Scoping validation: verify patient belongs to user's hospital
        metadata = stream.metadata or {}
        patient_id = metadata.get("patient_id")
        if patient_id:
            patient = await patients_col().find_one({
                "_id": ObjectId(patient_id),
                "hospital_id": str(current_user["hospital_id"])
            })
            if not patient:
                raise HTTPException(403, "Access denied. Scopes do not match.")

        data   = await stream.read()
        content_type = metadata.get("content_type", "image/jpeg")
        return StreamingResponse(io.BytesIO(data), media_type=content_type)
    except HTTPException as he:
        raise he
    except Exception:
        raise HTTPException(404, "Image not found in storage")


# ── Pydantic bodies for new endpoints ─────────────────────────────────────

class EmailBody(BaseModel):
    to_email: str
    message:  Optional[str] = ""


class ConsultBody(BaseModel):
    specialist_email: str
    specialist_type:  str = "Retinal Specialist"
    priority:         str = "Urgent"
    notes:            Optional[str] = ""


# ── Helper: fetch scan + patient + clinician ──────────────────────────────

async def _get_scan_context(scan_id: str, hospital_id: str):
    try:
        s_oid = ObjectId(scan_id)
    except Exception:
        raise HTTPException(400, "Invalid scan ID")

    scan = await scans_col().find_one({"_id": s_oid, "hospital_id": hospital_id})
    if not scan:
        raise HTTPException(404, "Scan not found")

    patient = await patients_col().find_one({"_id": ObjectId(scan["patient_id"]), "hospital_id": hospital_id})
    clinician = await users_col().find_one({"_id": ObjectId(scan.get("performed_by", "")), "hospital_id": hospital_id}) if scan.get("performed_by") else None

    return scan, patient, clinician


# ── POST /api/scans/{scan_id}/validate ───────────────────────────────────

@router.post("/{scan_id}/validate")
async def validate_scan(
    scan_id: str,
    current_user=Depends(require_roles(*READ_ROLES)),
):
    """
    Clinician validates and signs a scan report.
    Stores their name, license number, hospital, and timestamp in the scan document.
    Once validated, the PDF and email reports carry an official doctor stamp.
    """
    hospital_id = str(current_user["hospital_id"])
    try:
        s_oid = ObjectId(scan_id)
    except Exception:
        raise HTTPException(400, "Invalid scan ID")

    scan = await scans_col().find_one({"_id": s_oid, "hospital_id": hospital_id})
    if not scan:
        raise HTTPException(404, "Scan not found")

    clinician_name   = current_user.get("name", "Clinician")
    license_number   = current_user.get("license_number", "—")
    hospital_name    = current_user.get("hospital_name", "Hospital")
    validated_at     = datetime.utcnow()

    await scans_col().update_one(
        {"_id": s_oid},
        {"$set": {
            "validated":          True,
            "validated_by_name":  clinician_name,
            "validated_by_id":    str(current_user["_id"]),
            "validated_license":  license_number,
            "validated_hospital": hospital_name,
            "validated_at":       validated_at,
        }},
    )

    return {
        "ok":             True,
        "validated_by":   clinician_name,
        "license":        license_number,
        "hospital":       hospital_name,
        "validated_at":   validated_at.strftime("%d %B %Y, %H:%M UTC"),
    }


# ── GET /api/scans/{scan_id}/report  →  PDF download ─────────────────────

@router.get("/{scan_id}/report")
async def download_report(
    scan_id: str,
    current_user=Depends(require_roles(*READ_ROLES)),
):
    """Generate and stream a clinical PDF report for the scan."""
    hospital_id = str(current_user["hospital_id"])
    scan, patient, clinician = await _get_scan_context(scan_id, hospital_id)

    patient_name   = patient.get("name", "Unknown") if patient else "Unknown"
    clinician_name = clinician.get("name", "Clinician") if clinician else current_user.get("name", "Clinician")
    hospital_name  = current_user.get("hospital_name", "Hospital")
    dr_level       = scan["dr_level"]
    confidence     = scan.get("confidence", 0)
    findings       = scan.get("findings", "")
    recommendation = scan.get("recommendation", "")
    lesions        = scan.get("lesions", [])
    risk_label     = scan.get("risk_label", "—")
    blindness_risk = scan.get("blindness_risk_pct", 0)
    scan_date      = scan["created_at"].strftime("%d %B %Y")
    is_validated   = scan.get("validated", False)
    val_name       = scan.get("validated_by_name", clinician_name)
    val_license    = scan.get("validated_license", "—")
    val_hospital   = scan.get("validated_hospital", hospital_name)
    val_at         = scan.get("validated_at")
    val_date_str   = val_at.strftime("%d %B %Y, %H:%M UTC") if val_at else "—"

    DR_LABELS = ["No DR", "Mild DR", "Moderate DR", "Severe DR", "Proliferative DR"]
    DR_COLORS_HEX = ["#059669", "#65A30D", "#D97706", "#DC2626", "#7F1D1D"]
    dr_label  = DR_LABELS[min(dr_level, 4)]
    dr_color  = DR_COLORS_HEX[min(dr_level, 4)]

    # Pull blindness risk data for this DR level
    from app.services.email_service import BLINDNESS_RISK_DATA
    _risk_data = BLINDNESS_RISK_DATA[min(dr_level, 4)]

    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.lib import colors
        from reportlab.lib.units import mm
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
        from reportlab.lib.enums import TA_LEFT, TA_CENTER

        buf = io.BytesIO()
        doc = SimpleDocTemplate(
            buf, pagesize=A4,
            leftMargin=20*mm, rightMargin=20*mm,
            topMargin=18*mm, bottomMargin=18*mm,
        )

        styles   = getSampleStyleSheet()
        W, H     = A4
        col_w    = (W - 40*mm)

        # Color helpers
        def hex2color(h):
            h = h.lstrip("#")
            return colors.Color(*[int(h[i:i+2],16)/255 for i in (0,2,4)])

        PRIMARY  = hex2color("#1B4332")
        ACCENT   = hex2color("#40916C")
        BG_PALE  = hex2color("#D8F3DC")
        DR_C     = hex2color(dr_color)
        AMBER    = hex2color("#92400E")
        GRAY     = hex2color("#6B7280")
        LIGHT_BG = hex2color("#F5F1EA")
        BORDER   = hex2color("#E0D9CE")

        h1  = ParagraphStyle("h1",  fontSize=22, textColor=colors.white,    fontName="Helvetica-Bold", leading=26)
        h2  = ParagraphStyle("h2",  fontSize=14, textColor=PRIMARY,         fontName="Helvetica-Bold", leading=18)
        h3  = ParagraphStyle("h3",  fontSize=10, textColor=PRIMARY,         fontName="Helvetica-Bold", leading=14, spaceAfter=4)
        lbl = ParagraphStyle("lbl", fontSize=8,  textColor=GRAY,            fontName="Helvetica-Bold", leading=10, spaceAfter=2)
        bod = ParagraphStyle("bod", fontSize=10, textColor=hex2color("#374151"), fontName="Helvetica",  leading=15)
        sml = ParagraphStyle("sml", fontSize=8,  textColor=GRAY,            fontName="Helvetica",      leading=12)

        story = []

        # ── Header banner ──────────────────────────────────────
        header_data = [[
            Paragraph("RetinaAI", h1),
            Paragraph(f"<font color='#74C69D' size='8'>DIAGNOSTIC REPORT</font><br/>"
                      f"<font color='white' size='10'>{hospital_name}</font>", bod),
        ]]
        header_tbl = Table(header_data, colWidths=[col_w*0.5, col_w*0.5])
        header_tbl.setStyle(TableStyle([
            ("BACKGROUND",    (0,0), (-1,-1), PRIMARY),
            ("ROWPADDING",    (0,0), (-1,-1), 10),
            ("VALIGN",        (0,0), (-1,-1), "MIDDLE"),
            ("ALIGN",         (1,0), (1,0),   "RIGHT"),
        ]))
        story.append(header_tbl)
        story.append(Spacer(1, 6*mm))

        # ── Patient / scan meta ──────────────────────────────
        story.append(Paragraph("Patient Information", h2))
        story.append(Spacer(1, 2*mm))
        meta_rows = [
            ["Patient Name", patient_name, "Scan Date",       scan_date],
            ["Age / Gender",
             f"{patient.get('age','—')} / {patient.get('gender','—')}" if patient else "—",
             "Clinician",   clinician_name],
            ["Blood Pressure",
             patient.get("blood_pressure","—") if patient else "—",
             "Blood Sugar",
             f"{patient.get('blood_sugar','—')} mg/dL" if patient else "—"],
        ]
        meta_tbl = Table(
            [[Paragraph(str(v), lbl if i%2==0 else bod) for i,v in enumerate(row)] for row in meta_rows],
            colWidths=[col_w*0.2, col_w*0.3, col_w*0.2, col_w*0.3],
        )
        meta_tbl.setStyle(TableStyle([
            ("BACKGROUND",   (0,0), (-1,-1), LIGHT_BG),
            ("ROWPADDING",   (0,0), (-1,-1), 6),
            ("LINEBELOW",    (0,0), (-1,-2), 0.5, BORDER),
            ("VALIGN",       (0,0), (-1,-1), "TOP"),
        ]))
        story.append(meta_tbl)
        story.append(Spacer(1, 5*mm))

        # ── AI Diagnosis ──────────────────────────────────────
        story.append(HRFlowable(width=col_w, thickness=1, color=BORDER))
        story.append(Spacer(1, 3*mm))
        story.append(Paragraph("AI Diagnostic Result", h2))
        story.append(Spacer(1, 2*mm))

        diag_rows = [
            [Paragraph("Diagnosis", lbl), Paragraph(f"<b>{dr_label}</b>", ParagraphStyle("dr", fontSize=12, textColor=DR_C, fontName="Helvetica-Bold")),
             Paragraph("Confidence", lbl), Paragraph(f"<b>{confidence*100:.1f}%</b>", ParagraphStyle("conf", fontSize=12, textColor=DR_C, fontName="Helvetica-Bold"))],
            [Paragraph("Risk Level", lbl), Paragraph(risk_label, bod),
             Paragraph("Blindness Risk", lbl), Paragraph(f"{blindness_risk}%", bod)],
        ]
        diag_tbl = Table(
            diag_rows,
            colWidths=[col_w*0.2, col_w*0.3, col_w*0.2, col_w*0.3],
        )
        diag_tbl.setStyle(TableStyle([
            ("BACKGROUND",  (0,0), (-1,-1), hex2color("#F0FDF4")),
            ("ROWPADDING",  (0,0), (-1,-1), 7),
            ("LINEBELOW",   (0,0), (-1,-2), 0.5, BORDER),
            ("VALIGN",      (0,0), (-1,-1), "MIDDLE"),
        ]))
        story.append(diag_tbl)
        story.append(Spacer(1, 5*mm))

        # ── Findings ──────────────────────────────────────────
        story.append(Paragraph("Clinical Findings", h3))
        story.append(Paragraph(findings, bod))
        story.append(Spacer(1, 4*mm))

        # ── Recommendation ────────────────────────────────────
        rec_tbl = Table([[Paragraph("Recommendation", lbl), Paragraph(recommendation, bod)]],
                        colWidths=[col_w*0.25, col_w*0.75])
        rec_tbl.setStyle(TableStyle([
            ("BACKGROUND",  (0,0), (-1,-1), BG_PALE),
            ("ROWPADDING",  (0,0), (-1,-1), 8),
            ("LINEBEFORE",  (0,0), (0,0),   3, PRIMARY),
            ("VALIGN",      (0,0), (-1,-1), "TOP"),
        ]))
        story.append(rec_tbl)
        story.append(Spacer(1, 5*mm))

        # ── Blindness Risk Assessment ──────────────────────────
        story.append(HRFlowable(width=col_w, thickness=0.5, color=BORDER))
        story.append(Spacer(1, 3*mm))
        story.append(Paragraph("Blindness Risk Assessment", h2))
        story.append(Spacer(1, 2*mm))

        _RISK_COLOR = hex2color(_risk_data["color"])
        _RISK_BG    = hex2color(_risk_data["bg"])
        _RISK_BDR   = hex2color(_risk_data["border"])

        # Top row: level badge + probabilities
        risk_top = Table(
            [[
                Paragraph(f"<b>{_risk_data['level']} Risk</b>",
                           ParagraphStyle("rlvl", fontSize=13, textColor=_RISK_COLOR, fontName="Helvetica-Bold", leading=17)),
                Table(
                    [[
                        Table([[Paragraph("5-Year Probability", lbl)], [Paragraph(f"<b>{_risk_data['pct5yr']}</b>",
                               ParagraphStyle("r5", fontSize=14, textColor=_RISK_COLOR, fontName="Helvetica-Bold"))]],
                              colWidths=[col_w*0.22]),
                        Table([[Paragraph("10-Year Probability", lbl)], [Paragraph(f"<b>{_risk_data['pct10yr']}</b>",
                               ParagraphStyle("r10", fontSize=14, textColor=_RISK_COLOR, fontName="Helvetica-Bold"))]],
                              colWidths=[col_w*0.22]),
                    ]],
                    colWidths=[col_w*0.24, col_w*0.24],
                ),
            ]],
            colWidths=[col_w*0.45, col_w*0.55],
        )
        risk_top.setStyle(TableStyle([
            ("BACKGROUND",  (0,0), (-1,-1), _RISK_BG),
            ("ROWPADDING",  (0,0), (-1,-1), 9),
            ("BOX",         (0,0), (-1,-1), 1, _RISK_BDR),
            ("VALIGN",      (0,0), (-1,-1), "MIDDLE"),
            ("LINEAFTER",   (0,0), (0,0),   0.5, _RISK_BDR),
        ]))
        story.append(risk_top)
        story.append(Spacer(1, 3*mm))

        # Summary + Action
        risk_detail = Table(
            [[
                Paragraph(f"<b>Clinical Summary:</b> {_risk_data['summary']}", bod),
            ],
            [
                Paragraph(f"<b>Recommended Action:</b> {_risk_data['action']}", bod),
            ]],
            colWidths=[col_w],
        )
        risk_detail.setStyle(TableStyle([
            ("BACKGROUND",   (0,0), (-1,-1), _RISK_BG),
            ("ROWPADDING",   (0,0), (-1,-1), 7),
            ("LINEBELOW",    (0,0), (-1,-2), 0.5, _RISK_BDR),
            ("BOX",          (0,0), (-1,-1), 1, _RISK_BDR),
            ("LINEBEFORE",   (0,0), (0,-1), 3, _RISK_COLOR),
        ]))
        story.append(risk_detail)
        story.append(Spacer(1, 2*mm))
        story.append(Paragraph(f"Evidence source: {_risk_data['source']}",
                               ParagraphStyle("rsrc", fontSize=8, textColor=GRAY, fontName="Helvetica",
                                              leading=12, leftIndent=4, fontStyle="italic")))
        story.append(Spacer(1, 5*mm))

        # ── Lesions ───────────────────────────────────────────
        if lesions:
            story.append(Paragraph("Detected Lesions", h3))
            lesion_text = "  ·  ".join(lesions)
            story.append(Paragraph(lesion_text, bod))
            story.append(Spacer(1, 4*mm))

        # ── Doctor Stamp / Validation section ────────────────
        story.append(Spacer(1, 6*mm))
        story.append(HRFlowable(width=col_w, thickness=0.5, color=BORDER))
        story.append(Spacer(1, 4*mm))

        if is_validated:
            # ── Official circular doctor stamp ────────────────────
            import math
            from reportlab.platypus import Flowable

            class CircularStamp(Flowable):
                """Draws a professional circular medical stamp."""
                def __init__(self, doctor_name, hospital, license_no, date_str,
                             radius=38, primary_color=None, accent_color=None):
                    super().__init__()
                    self.doctor_name  = doctor_name
                    self.hospital     = hospital
                    self.license_no   = license_no
                    self.date_str     = date_str
                    self.r            = radius
                    self.primary      = primary_color or colors.HexColor("#1B4332")
                    self.accent       = accent_color  or colors.HexColor("#40916C")
                    self.width        = radius * 2 + 4
                    self.height       = radius * 2 + 4

                def draw(self):
                    c  = self.canv
                    cx = self.r + 2
                    cy = self.r + 2
                    r  = self.r

                    # Outer ring (thick border)
                    c.setStrokeColor(self.primary)
                    c.setLineWidth(2.5)
                    c.setFillColor(colors.white)
                    c.circle(cx, cy, r, stroke=1, fill=1)

                    # Inner ring (thin)
                    c.setLineWidth(1)
                    c.circle(cx, cy, r - 5, stroke=1, fill=0)

                    # Curved top text — hospital name
                    top_text = self.hospital.upper()
                    c.setFont("Helvetica-Bold", 6.5)
                    c.setFillColor(self.primary)
                    num_chars = len(top_text)
                    arc_r     = r - 9
                    angle_span = min(160, num_chars * 9)
                    start_angle = 90 + angle_span / 2
                    for i, ch in enumerate(top_text):
                        angle = math.radians(start_angle - (angle_span / max(num_chars-1,1)) * i)
                        tx = cx + arc_r * math.cos(angle)
                        ty = cy + arc_r * math.sin(angle)
                        c.saveState()
                        c.translate(tx, ty)
                        c.rotate(math.degrees(angle) - 90)
                        c.drawCentredString(0, 0, ch)
                        c.restoreState()

                    # Curved bottom text — license
                    bot_text = f"LIC: {self.license_no}"
                    num_b    = len(bot_text)
                    span_b   = min(140, num_b * 9)
                    start_b  = -(90 - span_b / 2)
                    c.setFont("Helvetica", 6)
                    for i, ch in enumerate(bot_text):
                        angle = math.radians(start_b + (span_b / max(num_b-1,1)) * i)
                        tx = cx + arc_r * math.cos(angle)
                        ty = cy + arc_r * math.sin(angle)
                        c.saveState()
                        c.translate(tx, ty)
                        c.rotate(math.degrees(angle) + 90)
                        c.drawCentredString(0, 0, ch)
                        c.restoreState()

                    # Small dots at left/right to separate top/bottom arcs
                    for angle_deg in [180, 0]:
                        angle = math.radians(angle_deg)
                        dx = cx + arc_r * math.cos(angle)
                        dy = cy + arc_r * math.sin(angle)
                        c.setFillColor(self.accent)
                        c.circle(dx, dy, 1.5, stroke=0, fill=1)

                    # Central checkmark
                    c.setFont("Helvetica-Bold", 22)
                    c.setFillColor(self.primary)
                    c.drawCentredString(cx, cy + 4, "✓")

                    # "VALIDATED" label below checkmark
                    c.setFont("Helvetica-Bold", 6)
                    c.setFillColor(self.accent)
                    c.drawCentredString(cx, cy - 8, "VALIDATED")

                    # Thin horizontal rule between checkmark and date
                    c.setStrokeColor(self.accent)
                    c.setLineWidth(0.5)
                    c.line(cx - 16, cy - 12, cx + 16, cy - 12)

                    # Date at the bottom inside circle
                    date_short = self.date_str.split(",")[0] if "," in self.date_str else self.date_str
                    c.setFont("Helvetica", 5.5)
                    c.setFillColor(colors.HexColor("#374151"))
                    c.drawCentredString(cx, cy - 20, date_short)

            stamp_style = ParagraphStyle("stamp", fontSize=9, fontName="Helvetica",
                                         textColor=hex2color("#1B4332"), leading=15)
            stamp_bold  = ParagraphStyle("stamp_b", fontSize=11, fontName="Helvetica-Bold",
                                         textColor=PRIMARY, leading=15)
            stamp_sub   = ParagraphStyle("stamp_s", fontSize=8.5, fontName="Helvetica",
                                         textColor=hex2color("#374151"), leading=13)

            stamp_left_rows = [
                [Paragraph("VALIDATED & SIGNED BY", lbl)],
                [Paragraph(val_name, stamp_bold)],
                [Paragraph(f"License No: {val_license}", stamp_style)],
                [Paragraph(val_hospital, stamp_sub)],
                [Paragraph(f"Signed: {val_date_str}", stamp_sub)],
            ]

            stamp_box_style = TableStyle([
                ("BOX",          (0,0), (-1,-1), 1.5, PRIMARY),
                ("BACKGROUND",   (0,0), (-1,-1), hex2color("#F0FDF4")),
                ("LEFTPADDING",  (0,0), (-1,-1), 12),
                ("RIGHTPADDING", (0,0), (-1,-1), 12),
                ("TOPPADDING",   (0,0), (-1,-1), 7),
                ("BOTTOMPADDING",(0,0), (-1,-1), 5),
                ("LINEBELOW",    (0,1), (0,1), 0.5, hex2color("#D1FAE5")),
            ])

            circular_stamp = CircularStamp(
                doctor_name  = val_name,
                hospital     = val_hospital,
                license_no   = val_license,
                date_str     = val_date_str,
                radius       = 42,
                primary_color= hex2color("#1B4332"),
                accent_color = hex2color("#40916C"),
            )

            stamp_data = [[
                Table([[r[0]] for r in stamp_left_rows],
                      colWidths=[col_w * 0.62],
                      style=stamp_box_style),
                circular_stamp,
            ]]
            stamp_tbl = Table(stamp_data, colWidths=[col_w * 0.65, col_w * 0.35])
            stamp_tbl.setStyle(TableStyle([
                ("VALIGN",       (0,0), (-1,-1), "MIDDLE"),
                ("ALIGN",        (1,0), (1,0),   "CENTER"),
                ("LEFTPADDING",  (1,0), (1,0),   14),
                ("BACKGROUND",   (1,0), (1,0),   hex2color("#F0FDF4")),
                ("BOX",          (1,0), (1,0),   1.5, PRIMARY),
            ]))
            story.append(stamp_tbl)

        else:
            # Not yet validated — show PRELIMINARY notice
            prelim_style = ParagraphStyle("prelim", fontSize=10, fontName="Helvetica-Bold",
                                          textColor=hex2color("#92400E"), alignment=TA_CENTER)
            prelim_sub   = ParagraphStyle("prelims", fontSize=8, fontName="Helvetica",
                                          textColor=hex2color("#92400E"), alignment=TA_CENTER)
            prelim_data  = [[
                Paragraph("⚠  PRELIMINARY REPORT — NOT YET VALIDATED", prelim_style),
                Paragraph(f"Prepared by {clinician_name} · {hospital_name} · Validation pending", prelim_sub),
            ]]
            prelim_tbl = Table(prelim_data, colWidths=[col_w * 0.6, col_w * 0.4])
            prelim_tbl.setStyle(TableStyle([
                ("BOX",         (0,0), (-1,-1), 1,   hex2color("#FCD34D")),
                ("BACKGROUND",  (0,0), (-1,-1), hex2color("#FFFBEB")),
                ("ROWPADDING",  (0,0), (-1,-1), 8),
                ("VALIGN",      (0,0), (-1,-1), "MIDDLE"),
            ]))
            story.append(prelim_tbl)

        # ── Footer ────────────────────────────────────────────
        story.append(Spacer(1, 5*mm))
        story.append(HRFlowable(width=col_w, thickness=0.5, color=BORDER))
        story.append(Spacer(1, 2*mm))
        story.append(Paragraph(
            f"Generated by RetinaAI Diagnostic Platform · {hospital_name} · {scan_date}. "
            "AI-assisted report — clinical judgement of the validating physician takes precedence.",
            sml,
        ))

        doc.build(story)
        buf.seek(0)

        filename = f"RetinaAI_Report_{patient_name.replace(' ','_')}_{scan_date.replace(' ','')}.pdf"
        return StreamingResponse(
            buf,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    except ImportError:
        raise HTTPException(500, "PDF generation unavailable — install reportlab: pip install reportlab")
    except Exception as e:
        logger.error(f"PDF generation failed: {e}")
        raise HTTPException(500, f"PDF generation error: {str(e)}")


# ── POST /api/scans/{scan_id}/email ───────────────────────────────────────

@router.post("/{scan_id}/email")
async def email_scan_result(
    scan_id: str,
    body: EmailBody,
    current_user=Depends(require_roles(*READ_ROLES)),
):
    """Email the scan result report to the given address."""
    hospital_id = str(current_user["hospital_id"])
    scan, patient, clinician = await _get_scan_context(scan_id, hospital_id)

    patient_name   = patient.get("name","Unknown") if patient else "Unknown"
    clinician_name = clinician.get("name","Clinician") if clinician else current_user.get("name","Clinician")
    hospital_name  = current_user.get("hospital_name","Hospital")

    val_at = scan.get("validated_at")
    html = scan_result_html(
        patient_name       = patient_name,
        dr_level           = scan["dr_level"],
        confidence         = scan.get("confidence", 0),
        findings           = scan.get("findings",""),
        recommendation     = scan.get("recommendation",""),
        lesions            = scan.get("lesions",[]),
        clinician_name     = clinician_name,
        hospital_name      = hospital_name,
        extra_message      = body.message or "",
        is_validated       = scan.get("validated", False),
        validated_license  = scan.get("validated_license", "—"),
        validated_at       = val_at.strftime("%d %B %Y, %H:%M UTC") if val_at else "",
    )

    sent = await send_email(
        to_email      = body.to_email,
        subject       = f"Your Retinal Scan Report — {hospital_name}",
        html_body     = html,
        hospital_name = hospital_name,
    )

    if sent:
        return {"ok": True, "message": f"Report emailed successfully to {body.to_email}"}
    else:
        return {
            "ok": False,
            "message": "Email not sent — Resend API key not configured.",
            "smtp_missing": True,
        }


# ── POST /api/scans/{scan_id}/consult ─────────────────────────────────────

@router.post("/{scan_id}/consult")
async def consult_specialist(
    scan_id: str,
    body: ConsultBody,
    current_user=Depends(require_roles(*READ_ROLES)),
):
    """Send a specialist referral email."""
    hospital_id = str(current_user["hospital_id"])
    scan, patient, _ = await _get_scan_context(scan_id, hospital_id)

    patient_name  = patient.get("name","Unknown") if patient else "Unknown"
    clinician_name= current_user.get("name","Clinician")
    hospital_name = current_user.get("hospital_name","Hospital")

    html = referral_html(
        patient_name        = patient_name,
        dr_level            = scan["dr_level"],
        confidence          = scan.get("confidence",0),
        findings            = scan.get("findings",""),
        recommendation      = scan.get("recommendation",""),
        specialist_type     = body.specialist_type,
        priority            = body.priority,
        notes               = body.notes or "",
        referring_clinician = clinician_name,
        hospital_name       = hospital_name,
    )

    sent = await send_email(
        to_email      = body.specialist_email,
        subject       = f"[{body.priority.upper()} REFERRAL] DR Patient — {patient_name} · {hospital_name}",
        html_body     = html,
        hospital_name = hospital_name,
    )

    if sent:
        return {"ok": True, "message": f"Referral sent successfully to {body.specialist_email}"}
    else:
        msg = "Referral not sent — Resend API key not configured."
        return {"ok": False, "message": msg, "smtp_missing": True}
