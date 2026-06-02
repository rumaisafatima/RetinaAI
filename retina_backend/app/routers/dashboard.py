from fastapi import APIRouter, Depends
from app.core.database import patients_col, scans_col
from app.core.security import require_roles
from app.schemas.scan import DashboardStats

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])

DR_LABELS = ["No DR", "Mild DR", "Moderate DR", "Severe DR", "Proliferative DR"]
DR_COLORS = ["#10D98B", "#A3E635", "#FBBF24", "#FB923C", "#F43F5E"]

READ_ROLES = ("ophthalmologist", "optometrist", "technician", "researcher")


@router.get("", response_model=DashboardStats)
async def get_dashboard(
    current_user=Depends(require_roles(*READ_ROLES)),
):
    hid = str(current_user["hospital_id"])

    # ── Totals ─────────────────────────────────────────────────────────────
    total_patients = await patients_col().count_documents({"hospital_id": hid})
    total_scans    = await scans_col().count_documents({"hospital_id": hid})

    # ── DR distribution ────────────────────────────────────────────────────
    dist_raw = await scans_col().aggregate([
        {"$match":  {"hospital_id": hid}},
        {"$group":  {"_id": "$dr_level", "count": {"$sum": 1}}},
        {"$sort":   {"_id": 1}},
    ]).to_list(length=10)
    dist_map = {d["_id"]: d["count"] for d in dist_raw}
    dr_distribution = [
        {"label": DR_LABELS[i], "count": dist_map.get(i, 0), "color": DR_COLORS[i]}
        for i in range(5)
    ]

    # ── High-risk patient count ────────────────────────────────────────────
    high_risk_patients = sum(dist_map.get(i, 0) for i in [3, 4])

    # ── Risk groups ────────────────────────────────────────────────────────
    risk_groups = [
        {"name": "Low Risk (0–1)",  "value": sum(dist_map.get(i, 0) for i in [0, 1])},
        {"name": "Moderate (2)",    "value": dist_map.get(2, 0)},
        {"name": "High Risk (3–4)", "value": sum(dist_map.get(i, 0) for i in [3, 4])},
    ]

    # ── Average blood sugar & age ──────────────────────────────────────────
    agg = await patients_col().aggregate([
        {"$match": {"hospital_id": hid}},
        {"$group": {
            "_id":       None,
            "avg_sugar": {"$avg": "$blood_sugar"},
            "avg_age":   {"$avg": "$age"},
        }},
    ]).to_list(length=1)
    avg_sugar = round(agg[0].get("avg_sugar") or 0, 1) if agg else 0.0
    avg_age   = round(agg[0].get("avg_age")   or 0, 1) if agg else 0.0

    # ── Recent scans — one entry per patient (their latest scan) ─────────────
    recent_raw = await scans_col().find(
        {"hospital_id": hid}
    ).sort("created_at", -1).limit(50).to_list(length=50)

    seen_patients = set()
    recent_scans  = []
    for s in recent_raw:
        pid = s["patient_id"]
        if pid in seen_patients:
            continue          # skip duplicate patients, keep only their latest
        seen_patients.add(pid)
        try:
            from bson import ObjectId
            patient = await patients_col().find_one({"_id": ObjectId(pid), "hospital_id": hid})
        except Exception:
            patient = None
        recent_scans.append({
            "scan_id":    str(s["_id"]),
            "patient_id": pid,
            "name":       patient["name"] if patient else "Unknown",
            "dr_label":   s["dr_label"],
            "dr_level":   s["dr_level"],
            "risk_pct":   s["blindness_risk_pct"],
            "date":       s["created_at"].strftime("%d %b %Y"),
        })
        if len(recent_scans) == 8:
            break

    # ── Monthly trend (last 6 months) ──────────────────────────────────────
    monthly_raw = await scans_col().aggregate([
        {"$match": {"hospital_id": hid}},
        {"$group": {
            "_id": {
                "year":  {"$year":  "$created_at"},
                "month": {"$month": "$created_at"},
            },
            "total":    {"$sum": 1},
            "high_risk": {"$sum": {"$cond": [{"$gte": ["$dr_level", 3]}, 1, 0]}},
        }},
        {"$sort": {"_id.year": -1, "_id.month": -1}},  # newest first
        {"$limit": 6},
    ]).to_list(length=6)

    # Reverse so chart renders oldest → newest (left to right)
    monthly_raw = list(reversed(monthly_raw))

    months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
    monthly_trend = [
        {
            "month":     months[m["_id"]["month"] - 1],
            "year":      m["_id"]["year"],
            "total":     m["total"],
            "high_risk": m["high_risk"],
        }
        for m in monthly_raw
    ]

    return DashboardStats(
        total_patients=total_patients,
        total_scans=total_scans,
        high_risk_patients=high_risk_patients,
        dr_distribution=dr_distribution,
        risk_groups=risk_groups,
        avg_blood_sugar=avg_sugar,
        avg_age=avg_age,
        recent_scans=recent_scans,
        monthly_trend=monthly_trend,
    )
