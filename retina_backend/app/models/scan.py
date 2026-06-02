from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from bson import ObjectId
from app.models.user import PyObjectId


class ScanDocument(BaseModel):
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    patient_id: str
    hospital_id: str                        # hospital scoping key
    performed_by: str                       # user _id who ran the scan

    original_image_path: str
    heatmap_image_path: Optional[str] = None

    dr_level: int                           # 0–4
    dr_label: str
    confidence: float
    confidences: List[float] = []

    findings: Optional[str]     = None
    recommendation: Optional[str] = None
    lesions: List[str] = []
    image_quality: Optional[str] = None

    blindness_risk_pct: int
    risk_label: str

    classifier: str = "pytorch"            # "pytorch" | "claude_vision" | "demo"

    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        populate_by_name   = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}
