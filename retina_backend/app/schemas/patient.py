from pydantic import BaseModel, Field, field_validator
from typing import Optional
from datetime import datetime


class PatientCreate(BaseModel):
    name: str = Field(..., min_length=1)
    age: int
    gender: str = "Male"
    blood_pressure: Optional[str]  = None
    blood_sugar: Optional[float]   = None
    notes: Optional[str]           = None
    doctor: Optional[str]          = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        stripped = v.strip() if v else ""
        if not stripped:
            raise ValueError("Patient name cannot be empty or only whitespace")
        return stripped


class PatientUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1)
    age: Optional[int]            = None
    gender: Optional[str]         = None
    blood_pressure: Optional[str] = None
    blood_sugar: Optional[float]  = None
    notes: Optional[str]          = None
    doctor: Optional[str]          = None
    next_scheduled: Optional[str]  = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            stripped = v.strip()
            if not stripped:
                raise ValueError("Patient name cannot be empty or only whitespace")
            return stripped
        return v



class PatientOut(BaseModel):
    id: str
    name: str
    age: int
    gender: str
    blood_pressure: Optional[str]
    blood_sugar: Optional[float]
    notes: Optional[str]
    doctor: Optional[str]          = None
    next_scheduled: Optional[str]  = None
    hospital_id: str
    created_by: str
    created_at: datetime
    updated_at: datetime
    # Aggregated from scans
    latest_dr_level: Optional[int]   = None
    latest_dr_label: Optional[str]   = None
    latest_risk_pct: Optional[int]   = None
    scan_count: int = 0
