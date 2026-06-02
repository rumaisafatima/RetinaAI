from fastapi import APIRouter, HTTPException, status, Depends, Request
from datetime import datetime, timedelta
from bson import ObjectId

from app.core.database import users_col, hospitals_col, get_db
from app.core.security import (
    hash_password, verify_password,
    create_access_token, get_current_user,
)
from pydantic import BaseModel
from app.schemas.auth import (
    LoginRequest, TokenResponse, UserOut, UpdateProfileRequest,
    UpdatePreferencesRequest, UserPreferences,
)

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

class CheckRoleRequest(BaseModel):
    email: str

class AdminSelfResetRequest(BaseModel):
    email: str
    new_password: str
    code: str

router = APIRouter(prefix="/api/auth", tags=["Auth"])


# ── Rate Limiter Helper ───────────────────────────────────────────────────
async def check_rate_limit(request: Request, email: str, endpoint: str, max_requests: int = 5, window_minutes: int = 1):
    ip = request.client.host if request.client else "unknown"
    cutoff = datetime.utcnow() - timedelta(minutes=window_minutes)
    
    count = await get_db()["rate_limits"].count_documents({
        "$or": [
            {"ip": ip},
            {"email": email.lower().strip() if email else ""}
        ],
        "endpoint": endpoint,
        "created_at": {"$gt": cutoff}
    })
    
    if count >= max_requests:
        raise HTTPException(
            status_code=429,
            detail=f"Too many requests. Please try again in {window_minutes} minute(s)."
        )
    
    await get_db()["rate_limits"].insert_one({
        "ip": ip,
        "email": email.lower().strip() if email else "",
        "endpoint": endpoint,
        "created_at": datetime.utcnow()
    })


# ── Serialise user doc ────────────────────────────────────────────────────
def _serialize_user(doc: dict, hospital_name: str = "") -> UserOut:
    raw_prefs = doc.get("preferences", {}) or {}
    prefs = UserPreferences(
        sensitivity = raw_prefs.get("sensitivity", 65),
        alerts      = raw_prefs.get("alerts",      True),
    )
    return UserOut(
        id=str(doc["_id"]),
        name=doc["name"],
        email=doc["email"],
        role=doc.get("role", ""),
        hospital_id=str(doc["hospital_id"]) if doc.get("hospital_id") else None,
        hospital_name=hospital_name or doc.get("hospital_name", ""),
        license_number=doc.get("license_number") or None,
        is_active=doc.get("is_active", True),
        created_at=doc["created_at"],
        preferences=prefs,
    )


async def _get_hospital_name(hospital_id: str) -> str:
    if not hospital_id:
        return ""
    try:
        h = await hospitals_col().find_one({"_id": ObjectId(hospital_id)})
        return h["name"] if h else ""
    except Exception:
        return ""


# ── POST /api/auth/login ──────────────────────────────────────────────────
@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, request: Request):
    await check_rate_limit(request, body.email, "login", max_requests=5, window_minutes=1)
    user = await users_col().find_one({"email": body.email})
    if not user or not verify_password(body.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if not user.get("is_active", True):
        raise HTTPException(
            status_code=403,
            detail="Your account has been deactivated. Contact your hospital administrator.",
        )

    hospital_name = await _get_hospital_name(str(user.get("hospital_id", "")))

    token = create_access_token({
        "sub":           str(user["_id"]),
        "email":         user["email"],
        "role":          user.get("role", ""),
        "hospital_id":   str(user["hospital_id"]) if user.get("hospital_id") else "",
        "hospital_name": hospital_name,
    })
    return TokenResponse(
        access_token=token,
        user=_serialize_user(user, hospital_name),
    )


# ── GET /api/auth/me ──────────────────────────────────────────────────────
@router.get("/me", response_model=UserOut)
async def me(current_user=Depends(get_current_user)):
    hospital_name = current_user.get("hospital_name") or \
        await _get_hospital_name(str(current_user.get("hospital_id", "")))
    return _serialize_user(current_user, hospital_name)


# ── PATCH /api/auth/me ────────────────────────────────────────────────────
@router.patch("/me", response_model=UserOut)
async def update_profile(
    body: UpdateProfileRequest,
    current_user=Depends(get_current_user),
):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        return await me(current_user)

    updates["updated_at"] = datetime.utcnow()
    await users_col().update_one(
        {"_id": current_user["_id"]},
        {"$set": updates},
    )
    updated       = await users_col().find_one({"_id": current_user["_id"]})
    hospital_name = current_user.get("hospital_name") or \
        await _get_hospital_name(str(updated.get("hospital_id", "")))
    return _serialize_user(updated, hospital_name)


# ── POST /api/auth/change-password ────────────────────────────────────────
@router.post("/change-password")
async def change_password(
    body: ChangePasswordRequest,
    current_user=Depends(get_current_user),
):
    if not verify_password(body.current_password, current_user["hashed_password"]):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    if len(body.new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters.")
    await users_col().update_one(
        {"_id": current_user["_id"]},
        {"$set": {"hashed_password": hash_password(body.new_password), "updated_at": datetime.utcnow()}},
    )
    return {"ok": True, "message": "Password updated successfully."}


# ── POST /api/auth/check-role ─────────────────────────────────────────────
# Public endpoint — returns only the role for a given email (no sensitive data).
# Used by the login page to decide whether to show the admin self-reset form
# or the "contact your administrator" message.
@router.post("/check-role")
async def check_role(body: CheckRoleRequest, request: Request):
    await check_rate_limit(request, body.email, "check-role", max_requests=3, window_minutes=1)
    user = await users_col().find_one(
        {"email": body.email.lower().strip()}
    )
    if not user:
        raise HTTPException(status_code=404, detail="No account found with that email.")
    if not user.get("is_active", True):
        raise HTTPException(
            status_code=403,
            detail="This account has been deactivated.",
        )
    
    role = user.get("role", "")
    if role == "hospital_admin":
        import secrets
        from datetime import timedelta
        from app.services.email_service import send_email
        import logging
        
        # Generate 6-digit cryptographically secure code
        otp = f"{secrets.randbelow(900000) + 100000}"
        expires_at = datetime.utcnow() + timedelta(minutes=10)
        
        # Persist code to user document in database
        await users_col().update_one(
            {"_id": user["_id"]},
            {"$set": {"reset_otp": otp, "reset_otp_expires": expires_at}}
        )
        
        # Terminal fallback log for local debugging/testing (essential for restricted plans)
        print(f"\n[SECURITY] Password Reset OTP generated for {user['email']}: {otp}\n", flush=True)
        logging.getLogger(__name__).info(f"Password Reset OTP generated for {user['email']}: {otp}")
        
        # Email OTP using Resend
        subject = "RetinaAI — Administrator Password Reset Code"
        html_body = f"""
        <div style="font-family: sans-serif; padding: 24px; max-width: 600px; margin: auto; border: 1px solid #e5e7eb; border-radius: 8px; background: #fff;">
          <h2 style="color: #1b4332; margin-top: 0;">Password Reset Request</h2>
          <p>Hello,</p>
          <p>We received a request to reset the password for your RetinaAI Administrator account.</p>
          <p>Please use the following 6-digit verification code to complete the reset. This code is valid for 10 minutes.</p>
          <div style="background: #f0fdf4; border: 1.5px solid #bbf7d0; border-radius: 6px; padding: 16px; font-size: 24px; font-weight: bold; text-align: center; color: #1b4332; letter-spacing: 4px; margin: 20px 0;">
            {otp}
          </div>
          <p style="color: #6b7280; font-size: 12px; margin-top: 24px;">If you did not request this password reset, you can safely ignore this email.</p>
        </div>
        """
        try:
            await send_email(to_email=user["email"], subject=subject, html_body=html_body, hospital_name="RetinaAI Admin")
        except Exception as e:
            logging.getLogger(__name__).warning(f"Failed to email reset OTP: {e}")

    return {"role": role}


# ── POST /api/auth/admin-reset-password ───────────────────────────────────
# Public endpoint — allows a hospital_admin to reset their OWN password
# without being logged in (forgot-password flow).
# Non-admins are explicitly rejected; they must go through their hospital admin.
@router.post("/admin-reset-password")
async def admin_reset_password(body: AdminSelfResetRequest, request: Request):
    await check_rate_limit(request, body.email, "admin-reset-password", max_requests=5, window_minutes=1)
    user = await users_col().find_one({"email": body.email.lower().strip()})
    if not user:
        raise HTTPException(status_code=404, detail="No account found with that email.")
    if user.get("role") != "hospital_admin":
        raise HTTPException(
            status_code=403,
            detail="Self-service password reset is only available to Hospital Administrators. "
                   "Please contact your hospital administrator to reset your password.",
        )
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="This account has been deactivated.")
    
    # Verify OTP code
    stored_otp = user.get("reset_otp")
    otp_expires = user.get("reset_otp_expires")
    
    if not stored_otp or stored_otp != body.code.strip():
        raise HTTPException(status_code=400, detail="Invalid verification code.")
    
    if not otp_expires or datetime.utcnow() > otp_expires:
        raise HTTPException(status_code=400, detail="Verification code has expired.")
        
    if len(body.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")
        
    # Reset password and clean up OTP fields
    await users_col().update_one(
        {"_id": user["_id"]},
        {
            "$set": {"hashed_password": hash_password(body.new_password), "updated_at": datetime.utcnow()},
            "$unset": {"reset_otp": "", "reset_otp_expires": ""}
        },
    )
    return {"ok": True, "message": "Password reset successfully."}


# ── PATCH /api/auth/preferences ───────────────────────────────────────────
@router.patch("/preferences", response_model=UserOut)
async def update_preferences(
    body: UpdatePreferencesRequest,
    current_user=Depends(get_current_user),
):
    """Save diagnostic preferences to the user's MongoDB document."""
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if updates:
        prefs_update = {f"preferences.{k}": v for k, v in updates.items()}
        prefs_update["updated_at"] = datetime.utcnow()
        await users_col().update_one(
            {"_id": current_user["_id"]},
            {"$set": prefs_update},
        )
    updated       = await users_col().find_one({"_id": current_user["_id"]})
    hospital_name = current_user.get("hospital_name") or \
        await _get_hospital_name(str(updated.get("hospital_id", "")))
    return _serialize_user(updated, hospital_name)
