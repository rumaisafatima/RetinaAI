from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional
from datetime import datetime


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class UserPreferences(BaseModel):
    sensitivity: int = 65    # AI detection sensitivity 0–100
    alerts: bool     = True  # Clinical alerts on/off


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    role: str
    hospital_id: Optional[str]    = None
    hospital_name: Optional[str]  = None
    license_number: Optional[str] = None
    is_active: bool               = True
    created_at: datetime
    preferences: UserPreferences  = UserPreferences()


class UpdateProfileRequest(BaseModel):
    name: Optional[str]           = None
    license_number: Optional[str] = None


class UpdatePreferencesRequest(BaseModel):
    sensitivity: Optional[int]  = None
    alerts: Optional[bool]      = None

    @field_validator("sensitivity")
    @classmethod
    def validate_sensitivity(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and (v < 0 or v > 100):
            raise ValueError("Sensitivity must be between 0 and 100")
        return v


TokenResponse.model_rebuild()
