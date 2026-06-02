"""
Seed the MongoDB database with demo data.
Run AFTER the server is running:
    python seed_db.py
"""
import asyncio
from datetime import datetime, timedelta
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
import random

MONGO_URI = "mongodb://localhost:27017"
DB_NAME   = "retinaai"

pwd_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")

DR_LABELS  = ["No DR","Mild DR","Moderate DR","Severe DR","Proliferative DR"]
RISK_PCT   = [3, 18, 42, 68, 93]
RISK_LABEL = ["Very Low","Low","Moderate","High","Very High"]

DEMO_PATIENTS = [
    {"name":"Ahmed Khan",       "age":52,"gender":"Male",  "bp":"130/85","sugar":182,"dr":2},
    {"name":"Fatima Ali",       "age":48,"gender":"Female","bp":"125/80","sugar":145,"dr":0},
    {"name":"Muhammad Raza",    "age":63,"gender":"Male",  "bp":"145/90","sugar":224,"dr":4},
    {"name":"Sara Ahmed",       "age":55,"gender":"Female","bp":"135/88","sugar":197,"dr":3},
    {"name":"Hassan Mirza",     "age":41,"gender":"Male",  "bp":"120/78","sugar":165,"dr":1},
    {"name":"Aisha Malik",      "age":58,"gender":"Female","bp":"140/92","sugar":243,"dr":4},
    {"name":"Ali Hassan",       "age":45,"gender":"Male",  "bp":"128/82","sugar":155,"dr":1},
    {"name":"Zainab Hussain",   "age":67,"gender":"Female","bp":"150/95","sugar":281,"dr":3},
    {"name":"Omar Sheikh",      "age":38,"gender":"Male",  "bp":"118/76","sugar":131,"dr":0},
    {"name":"Nadia Iqbal",      "age":72,"gender":"Female","bp":"155/98","sugar":312,"dr":4},
    {"name":"Tariq Baig",       "age":49,"gender":"Male",  "bp":"132/86","sugar":176,"dr":2},
    {"name":"Sana Khan",        "age":44,"gender":"Female","bp":"122/80","sugar":160,"dr":1},
    {"name":"Bilal Chaudhry",   "age":60,"gender":"Male",  "bp":"142/91","sugar":208,"dr":2},
    {"name":"Hina Qureshi",     "age":35,"gender":"Female","bp":"115/75","sugar":125,"dr":0},
    {"name":"Kamran Javed",     "age":56,"gender":"Male",  "bp":"138/89","sugar":231,"dr":3},
]

FINDINGS = [
    "No signs of diabetic retinopathy detected.",
    "Mild NPDR. Scattered microaneurysms in posterior pole.",
    "Moderate NPDR. Microaneurysms and hard exudates across multiple quadrants.",
    "Severe NPDR. Haemorrhages, venous beading, and IRMA present.",
    "Proliferative DR. Neovascularisation and fibrovascular proliferation noted.",
]
RECOMMENDATIONS = [
    "Continue annual screening.",
    "Repeat imaging in 12 months. Optimise HbA1c.",
    "Refer to ophthalmologist within 3 months.",
    "Urgent ophthalmology referral within 4 weeks.",
    "Emergency referral — anti-VEGF therapy may be required.",
]


async def seed():
    client = AsyncIOMotorClient(MONGO_URI)
    db     = client[DB_NAME]

    # ── Create demo doctor ─────────────────────────────────────────────
    existing = await db.users.find_one({"email": "demo@retinaai.com"})
    if existing:
        print("Demo user already exists — skipping user creation.")
        user_id = str(existing["_id"])
    else:
        from bson import ObjectId
        result = await db.users.insert_one({
            "name":            "Dr. Demo User",
            "email":           "demo@retinaai.com",
            "hashed_password": pwd_ctx.hash("demo1234"),
            "role":            "Ophthalmologist",
            "hospital":        "RetinaAI Demo Hospital",
            "is_active":       True,
            "created_at":      datetime.utcnow(),
            "updated_at":      datetime.utcnow(),
        })
        user_id = str(result.inserted_id)
        print(f"Created demo user  →  id: {user_id}")
        print("  Email:    demo@retinaai.com")
        print("  Password: demo1234")

    # ── Create patients + scans ────────────────────────────────────────
    from bson import ObjectId
    base_date = datetime.utcnow() - timedelta(days=120)

    for i, p in enumerate(DEMO_PATIENTS):
        # Check if patient already exists
        exists = await db.patients.find_one({"name": p["name"], "created_by": user_id})
        if exists:
            print(f"  Patient already exists: {p['name']}")
            continue

        created_at = base_date + timedelta(days=i * 7)

        # Insert patient
        pat_result = await db.patients.insert_one({
            "name":            p["name"],
            "age":             p["age"],
            "gender":          p["gender"],
            "blood_pressure":  p["bp"],
            "blood_sugar":     float(p["sugar"]),
            "notes":           "Seeded demo record",
            "created_by":      user_id,
            "created_at":      created_at,
            "updated_at":      created_at,
        })
        patient_id = str(pat_result.inserted_id)

        # Insert a scan for that patient
        dr = p["dr"]
        confs = [0.02] * 5
        confs[dr] = 0.80
        rem = 1.0 - 0.80 - 0.02 * 4
        confs[(dr + 1) % 5] += rem

        await db.scans.insert_one({
            "patient_id":          patient_id,
            "created_by":          user_id,
            "original_image_path": "seed_placeholder.jpg",
            "heatmap_image_path":  None,
            "dr_level":            dr,
            "dr_label":            DR_LABELS[dr],
            "confidence":          0.80,
            "confidences":         confs,
            "findings":            FINDINGS[dr],
            "recommendation":      RECOMMENDATIONS[dr],
            "lesions":             [],
            "image_quality":       "Good",
            "blindness_risk_pct":  RISK_PCT[dr],
            "risk_label":          RISK_LABEL[dr],
            "classifier":          "seed",
            "created_at":          created_at,
        })
        print(f"  Seeded: {p['name']:<22}  DR={DR_LABELS[dr]}")

    print("\nDatabase seeded successfully.")
    client.close()


if __name__ == "__main__":
    asyncio.run(seed())
