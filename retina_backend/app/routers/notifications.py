"""
RetinaAI — Notifications Router
─────────────────────────────────
GET    /api/notifications          list (newest first, max 50)
GET    /api/notifications/unread-count
PATCH  /api/notifications/{id}/read
PATCH  /api/notifications/read-all
DELETE /api/notifications/{id}
"""
from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId
from datetime import datetime
from typing import List

from app.core.security import get_current_user
from app.core.database import get_db

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


def _fmt(doc: dict) -> dict:
    return {
        "id":           str(doc["_id"]),
        "type":         doc.get("type", "info"),
        "title":        doc.get("title", ""),
        "message":      doc.get("message", ""),
        "scan_id":      doc.get("scan_id"),
        "patient_id":   doc.get("patient_id"),
        "patient_name": doc.get("patient_name", ""),
        "is_read":      doc.get("is_read", False),
        "created_at":   doc["created_at"].isoformat(),
    }


@router.get("", response_model=List[dict])
async def list_notifications(current_user=Depends(get_current_user)):
    db   = get_db()
    docs = await db.notifications.find(
        {"user_id": str(current_user["_id"])}
    ).sort("created_at", -1).to_list(50)
    return [_fmt(d) for d in docs]


@router.get("/unread-count")
async def unread_count(current_user=Depends(get_current_user)):
    db    = get_db()
    count = await db.notifications.count_documents(
        {"user_id": str(current_user["_id"]), "is_read": False}
    )
    return {"count": count}


@router.patch("/read-all")
async def mark_all_read(current_user=Depends(get_current_user)):
    db = get_db()
    await db.notifications.update_many(
        {"user_id": str(current_user["_id"]), "is_read": False},
        {"$set": {"is_read": True, "updated_at": datetime.utcnow()}},
    )
    return {"ok": True}


@router.patch("/{notification_id}/read")
async def mark_one_read(notification_id: str, current_user=Depends(get_current_user)):
    db = get_db()
    try:
        oid = ObjectId(notification_id)
    except Exception:
        raise HTTPException(400, "Invalid notification ID")
    await db.notifications.update_one(
        {"_id": oid, "user_id": str(current_user["_id"])},
        {"$set": {"is_read": True, "updated_at": datetime.utcnow()}},
    )
    return {"ok": True}


@router.delete("/{notification_id}")
async def delete_notification(notification_id: str, current_user=Depends(get_current_user)):
    db = get_db()
    try:
        oid = ObjectId(notification_id)
    except Exception:
        raise HTTPException(400, "Invalid notification ID")
    await db.notifications.delete_one(
        {"_id": oid, "user_id": str(current_user["_id"])}
    )
    return {"ok": True}


# ── Helper: low-confidence scan notification ──────────────────────────────

async def create_low_confidence_notification(
    db,
    scan_id: str,
    patient_id: str,
    patient_name: str,
    confidence: float,
    hospital_id: str,
    performing_user_id: str,
):
    """Fires when AI confidence < 50% — asks the clinician to manually review."""
    now = datetime.utcnow()
    pct = round(confidence * 100, 1)
    await db.notifications.insert_one({
        "user_id":      performing_user_id,
        "hospital_id":  hospital_id,
        "type":         "warning",
        "title":        f"🟡 Low Confidence Scan — Manual Review Needed",
        "message":      (f"AI confidence for {patient_name} is only {pct}%. "
                         f"Image quality may be poor or findings are ambiguous. "
                         f"Please review manually before finalising."),
        "scan_id":      scan_id,
        "patient_id":   patient_id,
        "patient_name": patient_name,
        "is_read":      False,
        "created_at":   now,
        "updated_at":   now,
    })


# ── Helper: DR stage worsened notification ────────────────────────────────

async def create_stage_worsened_notification(
    db,
    scan_id: str,
    patient_id: str,
    patient_name: str,
    prev_level: int,
    new_level: int,
    hospital_id: str,
    performing_user_id: str,
):
    """Fires when the new DR level is higher than the patient's previous scan."""
    DR_LABELS = ["Normal", "Mild DR", "Moderate DR", "Severe DR", "Proliferative DR"]
    now   = datetime.utcnow()
    delta = new_level - prev_level
    urgency = "Urgent specialist review recommended." if new_level >= 3 else "Schedule a follow-up within 4–6 weeks."

    ntype = "critical" if new_level >= 3 else "warning"

    # Notify the performing clinician
    recipient_ids = {performing_user_id}

    # For severe/proliferative progressions also notify ophthalmologists + admins
    if new_level >= 3:
        cursor = db.users.find({
            "hospital_id": hospital_id,
            "is_active":   True,
            "role":        {"$in": ["ophthalmologist", "hospital_admin"]},
        })
        async for u in cursor:
            recipient_ids.add(str(u["_id"]))

    docs = [
        {
            "user_id":      uid,
            "hospital_id":  hospital_id,
            "type":         ntype,
            "title":        f"📈 DR Stage Worsened — {patient_name}",
            "message":      (f"{patient_name}'s retinopathy has progressed from "
                             f"{DR_LABELS[prev_level]} → {DR_LABELS[new_level]} "
                             f"(+{delta} stage{'s' if delta > 1 else ''}). {urgency}"),
            "scan_id":      scan_id,
            "patient_id":   patient_id,
            "patient_name": patient_name,
            "is_read":      False,
            "created_at":   now,
            "updated_at":   now,
        }
        for uid in recipient_ids
    ]
    if docs:
        await db.notifications.insert_many(docs)


# ── Helper: auto-create notifications after a scan ────────────────────────

async def create_scan_notifications(
    db,
    scan_id: str,
    patient_id: str,
    patient_name: str,
    dr_level: int,
    hospital_id: str,
    performing_user_id: str,
    performing_user_name: str,
):
    """
    Called from scans.py after a scan is saved.
    - DR 0-1: notify only the performing clinician
    - DR 2  : notify performing clinician
    - DR 3+ : notify performing clinician + all ophthalmologists + hospital admins
    """
    DR_LABELS  = ["Normal", "Mild DR", "Moderate DR", "Severe DR", "Proliferative DR"]
    now        = datetime.utcnow()

    # Decide notification type and message
    if dr_level >= 3:
        ntype   = "critical"
        title   = f"⚠ Critical — {DR_LABELS[dr_level]} Detected"
        message = (f"Patient {patient_name} has been classified as "
                   f"{DR_LABELS[dr_level]}. Urgent review required.")
    elif dr_level == 2:
        ntype   = "warning"
        title   = f"Moderate DR Detected"
        message = (f"Patient {patient_name} shows Moderate NPDR. "
                   f"Schedule follow-up within 3 months.")
    elif dr_level == 1:
        ntype   = "info"
        title   = "Mild DR — Follow-up Advised"
        message = f"Patient {patient_name}: Mild NPDR detected. Annual monitoring recommended."
    else:
        # No DR — no notification needed unless you want one
        return

    # Collect recipient user IDs
    recipient_ids = {performing_user_id}

    if dr_level >= 3:
        # Also notify all ophthalmologists and admins in same hospital
        cursor = db.users.find({
            "hospital_id": hospital_id,
            "is_active":   True,
            "role":        {"$in": ["ophthalmologist", "hospital_admin"]},
        })
        async for u in cursor:
            recipient_ids.add(str(u["_id"]))

    # Insert one notification per recipient
    docs = [
        {
            "user_id":      uid,
            "hospital_id":  hospital_id,
            "type":         ntype,
            "title":        title,
            "message":      message,
            "scan_id":      scan_id,
            "patient_id":   patient_id,
            "patient_name": patient_name,
            "is_read":      False,
            "created_at":   now,
            "updated_at":   now,
        }
        for uid in recipient_ids
    ]
    if docs:
        await db.notifications.insert_many(docs)
