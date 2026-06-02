from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional
from datetime import datetime


ALLOWED_ROLES = {"ophthalmologist", "optometrist", "technician", "researcher"}


class CreateStaffRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str

    @field_validator("password")
    @classmethod
    def password_min_length(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v

    @field_validator("role")
    @classmethod
    def role_must_be_valid(cls, v: str) -> str:
        v = v.lower()
        if v not in ALLOWED_ROLES:
            raise ValueError(f"Role must be one of: {', '.join(sorted(ALLOWED_ROLES))}")
        return v


class StaffOut(BaseModel):
    id: str
    name: str
    email: str
    role: str
    hospital_id: Optional[str] = None
    is_active: bool
    assigned_by: Optional[str] = None
    created_at: datetime


class UpdateStaffRequest(BaseModel):
    name: Optional[str]      = None
    is_active: Optional[bool] = None


class ResetPasswordRequest(BaseModel):
    new_password: str

    @field_validator("new_password")
    @classmethod
    def password_min_length(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class HospitalOut(BaseModel):
    id: str
    name: str
    address: Optional[str] = None
