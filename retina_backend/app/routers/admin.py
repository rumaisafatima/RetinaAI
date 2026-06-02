from fastapi import APIRouter, HTTPException, status, Depends
from datetime import datetime
from bson import ObjectId

from app.core.database import users_col, hospitals_col
from app.core.security import hash_password, require_roles
from app.schemas.admin import (
    CreateStaffRequest, StaffOut,
    UpdateStaffRequest, ResetPasswordRequest, HospitalOut,
)

router = APIRouter(prefix="/api/admin", tags=["Admin"])

# Only hospital_admin may access these endpoints
_admin = require_roles("hospital_admin")


def _serialize_staff(doc: dict) -> StaffOut:
    return StaffOut(
        id=str(doc["_id"]),
        name=doc["name"],
        email=doc["email"],
        role=doc.get("role", ""),
        hospital_id=str(doc["hospital_id"]) if doc.get("hospital_id") else None,
        is_active=doc.get("is_active", True),
        assigned_by=doc.get("assigned_by"),
        created_at=doc["created_at"],
    )


# ── GET /api/admin/hospital ────────────────────────────────────────────────
@router.get("/hospital", response_model=HospitalOut)
async def get_hospital(admin=Depends(_admin)):
    h = await hospitals_col().find_one({"_id": ObjectId(str(admin["hospital_id"]))})
    if not h:
        raise HTTPException(status_code=404, detail="Hospital not found")
    return HospitalOut(
        id=str(h["_id"]),
        name=h["name"],
        address=h.get("address"),
    )


# ── POST /api/admin/users ──────────────────────────────────────────────────
@router.post("/users", response_model=StaffOut, status_code=201)
async def create_staff(body: CreateStaffRequest, admin=Depends(_admin)):
    # Email uniqueness
    if await users_col().find_one({"email": body.email}):
        raise HTTPException(status_code=400, detail="Email address is already in use")

    doc = {
        "name":            body.name,
        "email":           body.email,
        "hashed_password": hash_password(body.password),
        "role":            body.role,          # already normalised to lowercase by validator
        "hospital_id":     str(admin["hospital_id"]),
        "assigned_by":     str(admin["_id"]),
        "is_active":       True,
        "created_at":      datetime.utcnow(),
        "updated_at":      datetime.utcnow(),
    }
    result     = await users_col().insert_one(doc)
    doc["_id"] = result.inserted_id
    return _serialize_staff(doc)


# ── GET /api/admin/users ───────────────────────────────────────────────────
@router.get("/users", response_model=list[StaffOut])
async def list_staff(admin=Depends(_admin)):
    cursor = users_col().find({
        "hospital_id": str(admin["hospital_id"]),
        "role":        {"$ne": "hospital_admin"},
    }).sort("created_at", -1)
    docs = await cursor.to_list(length=500)
    return [_serialize_staff(d) for d in docs]


# ── PATCH /api/admin/users/{id} ────────────────────────────────────────────
@router.patch("/users/{user_id}", response_model=StaffOut)
async def update_staff(
    user_id: str,
    body: UpdateStaffRequest,
    admin=Depends(_admin),
):
    try:
        u_oid = ObjectId(user_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid user ID")

    target = await users_col().find_one({
        "_id":         u_oid,
        "hospital_id": str(admin["hospital_id"]),
    })
    if not target:
        raise HTTPException(status_code=404, detail="Staff member not found")
    if target.get("role") == "hospital_admin":
        raise HTTPException(status_code=403, detail="Cannot modify another admin account")

    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    updates["updated_at"] = datetime.utcnow()

    await users_col().update_one({"_id": u_oid}, {"$set": updates})
    updated = await users_col().find_one({"_id": u_oid})
    return _serialize_staff(updated)


# ── DELETE /api/admin/users/{id} ──────────────────────────────────────────
@router.delete("/users/{user_id}", status_code=200)
async def delete_staff(
    user_id: str,
    admin=Depends(_admin),
):
    try:
        u_oid = ObjectId(user_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid user ID")

    target = await users_col().find_one({
        "_id":         u_oid,
        "hospital_id": str(admin["hospital_id"]),
    })
    if not target:
        raise HTTPException(status_code=404, detail="Staff member not found")
    if target.get("role") == "hospital_admin":
        raise HTTPException(status_code=403, detail="Cannot delete another administrator account")

    await users_col().delete_one({"_id": u_oid})
    return {"ok": True, "message": f"Account for {target['name']} has been permanently deleted."}


# ── PATCH /api/admin/users/{id}/reset-password ─────────────────────────────
@router.patch("/users/{user_id}/reset-password", response_model=StaffOut)
async def reset_password(
    user_id: str,
    body: ResetPasswordRequest,
    admin=Depends(_admin),
):
    try:
        u_oid = ObjectId(user_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid user ID")

    target = await users_col().find_one({
        "_id":         u_oid,
        "hospital_id": str(admin["hospital_id"]),
    })
    if not target:
        raise HTTPException(status_code=404, detail="Staff member not found")
    if target.get("role") == "hospital_admin":
        raise HTTPException(status_code=403, detail="Cannot reset another admin's password")

    await users_col().update_one(
        {"_id": u_oid},
        {"$set": {
            "hashed_password": hash_password(body.new_password),
            "updated_at":      datetime.utcnow(),
        }},
    )
    updated = await users_col().find_one({"_id": u_oid})
    return _serialize_staff(updated)
