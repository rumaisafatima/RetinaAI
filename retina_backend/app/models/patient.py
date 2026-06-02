from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from bson import ObjectId
from app.models.user import PyObjectId


class PatientDocument(BaseModel):
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    name: str
    age: int
    gender: str = "Male"
    blood_pressure: Optional[str] = None   # e.g. "130/85"
    blood_sugar: Optional[float]   = None  # mg/dL
    notes: Optional[str]           = None
    hospital_id: str                       # scoping key — all staff of this hospital share patients
    created_by: str                        # user _id who registered the patient
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        populate_by_name   = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}
