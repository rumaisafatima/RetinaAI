from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class ScanOut(BaseModel):
    id: str
    patient_id: str
    performed_by: str
    hospital_id: str
    original_image_url: str
    heatmap_image_url: Optional[str]
    dr_level: int
    dr_label: str
    confidence: float
    confidences: List[float]
    findings: Optional[str]
    recommendation: Optional[str]
    lesions: List[str]
    image_quality: Optional[str]
    blindness_risk_pct: int
    risk_label: str
    classifier: str
    created_at: datetime
    validated: Optional[bool] = False
    validated_by_name: Optional[str] = None
    validated_at: Optional[datetime] = None
    validated_license: Optional[str] = None
    validated_hospital: Optional[str] = None


class DashboardStats(BaseModel):
    total_patients: int
    total_scans: int
    high_risk_patients: int
    dr_distribution: List[dict]
    risk_groups: List[dict]
    avg_blood_sugar: float
    avg_age: float
    recent_scans: List[dict]
    monthly_trend: List[dict]
