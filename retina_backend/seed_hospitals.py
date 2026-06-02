"""
RetinaAI — Multi-Hospital Seed Script
======================================
Run ONCE after deployment to create 4 hospitals, their admins,
and demo clinical staff + patients for each hospital.

    cd retina_backend
    python seed_hospitals.py

Idempotent — safe to run multiple times (upserts, no duplicates).
"""
import asyncio
import bcrypt
from datetime import datetime, timedelta
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os, sys
from dotenv import load_dotenv

# Load .env file so MONGO_URI etc. are available
load_dotenv()

# ── Config ─────────────────────────────────────────────────────────────────
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
DB_NAME   = os.getenv("MONGO_DB",  "retinaai")

# ── Hospital definitions ───────────────────────────────────────────────────
HOSPITALS = [
    {
        "key":     "city_eye",
        "name":    "City Eye Hospital",
        "address": "12 Cornea Street, Karachi, Pakistan",
        "admin": {
            "name":     "Admin — City Eye Hospital",
            "email":    "admin@cityeyehospital.com",
            "password": "CityEye@2025",
        },
    },
    {
        "key":     "metro_retina",
        "name":    "Metro Retina Clinic",
        "address": "45 Retinal Avenue, Lahore, Pakistan",
        "admin": {
            "name":     "Admin — Metro Retina Clinic",
            "email":    "admin@metroretina.com",
            "password": "MetroRetina@2025",
        },
    },
    {
        "key":     "national_vision",
        "name":    "National Vision Centre",
        "address": "7 Optic Lane, Islamabad, Pakistan",
        "admin": {
            "name":     "Admin — National Vision Centre",
            "email":    "admin@nationalvision.com",
            "password": "NationalVision@2025",
        },
    },
    {
        "key":     "regional_eye",
        "name":    "Regional Eye Institute",
        "address": "88 Macula Road, Peshawar, Pakistan",
        "admin": {
            "name":     "Admin — Regional Eye Institute",
            "email":    "admin@regionaleye.com",
            "password": "RegionalEye@2025",
        },
    },
]

# ── Demo clinical staff (seeded for City Eye Hospital only) ────────────────
DEMO_STAFF = [
    {
        "name":     "Dr. Ayesha Siddiqui",
        "email":    "ayesha.siddiqui@cityeyehospital.com",
        "password": "Staff@CityEye1",
        "role":     "ophthalmologist",
    },
    {
        "name":     "Dr. Bilal Farooq",
        "email":    "bilal.farooq@cityeyehospital.com",
        "password": "Staff@CityEye2",
        "role":     "optometrist",
    },
    {
        "name":     "Usman Tariq",
        "email":    "usman.tariq@cityeyehospital.com",
        "password": "Staff@CityEye3",
        "role":     "technician",
    },
    {
        "name":     "Dr. Hira Noor",
        "email":    "hira.noor@cityeyehospital.com",
        "password": "Staff@CityEye4",
        "role":     "researcher",
    },
]

# ── Demo patients (seeded for City Eye Hospital) ───────────────────────────
DEMO_PATIENTS = [
    {"name": "Ahmed Khan",      "age": 52, "gender": "Male",   "bp": "130/85", "sugar": 182, "dr": 2},
    {"name": "Fatima Ali",      "age": 48, "gender": "Female", "bp": "125/80", "sugar": 145, "dr": 0},
    {"name": "Muhammad Raza",   "age": 63, "gender": "Male",   "bp": "145/90", "sugar": 224, "dr": 4},
    {"name": "Sara Ahmed",      "age": 55, "gender": "Female", "bp": "135/88", "sugar": 197, "dr": 3},
    {"name": "Hassan Mirza",    "age": 41, "gender": "Male",   "bp": "120/78", "sugar": 165, "dr": 1},
    {"name": "Aisha Malik",     "age": 58, "gender": "Female", "bp": "140/92", "sugar": 243, "dr": 4},
    {"name": "Ali Hassan",      "age": 45, "gender": "Male",   "bp": "128/82", "sugar": 155, "dr": 1},
    {"name": "Zainab Hussain",  "age": 67, "gender": "Female", "bp": "150/95", "sugar": 281, "dr": 3},
    {"name": "Omar Sheikh",     "age": 38, "gender": "Male",   "bp": "118/76", "sugar": 131, "dr": 0},
    {"name": "Nadia Iqbal",     "age": 72, "gender": "Female", "bp": "155/98", "sugar": 312, "dr": 4},
    {"name": "Tariq Baig",      "age": 49, "gender": "Male",   "bp": "132/86", "sugar": 176, "dr": 2},
    {"name": "Sana Khan",       "age": 44, "gender": "Female", "bp": "122/80", "sugar": 160, "dr": 1},
    {"name": "Bilal Chaudhry",  "age": 60, "gender": "Male",   "bp": "142/91", "sugar": 208, "dr": 2},
    {"name": "Hina Qureshi",    "age": 35, "gender": "Female", "bp": "115/75", "sugar": 125, "dr": 0},
    {"name": "Kamran Javed",    "age": 56, "gender": "Male",   "bp": "138/89", "sugar": 231, "dr": 3},
]

DR_LABELS  = ["No DR", "Mild DR", "Moderate DR", "Severe DR", "Proliferative DR"]
RISK_PCT   = [3, 18, 42, 68, 93]
RISK_LABEL = ["Very Low", "Low", "Moderate", "High", "Very High"]

FINDINGS = [
    "No signs of diabetic retinopathy detected. Retinal vasculature appears normal.",
    "Mild non-proliferative DR. Scattered microaneurysms visible in posterior pole.",
    "Moderate NPDR. Microaneurysms and hard exudates present across multiple quadrants.",
    "Severe NPDR. Haemorrhages in all four quadrants, venous beading, and IRMA noted.",
    "Proliferative DR. Active neovascularisation and fibrovascular proliferation detected.",
]
RECOMMENDATIONS = [
    "Continue annual retinal screening. Maintain optimal HbA1c and blood pressure.",
    "Repeat imaging in 12 months. Optimise HbA1c target (<7%). Lifestyle counselling advised.",
    "Ophthalmology referral within 3 months. Tighten glycaemic and blood pressure control.",
    "Urgent ophthalmology referral within 4 weeks. Panretinal photocoagulation may be required.",
    "Emergency referral — anti-VEGF therapy and/or vitreoretinal surgery evaluation needed.",
]


def _hash(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


async def seed():
    client = AsyncIOMotorClient(MONGO_URI)
    db     = client[DB_NAME]

    print("\n" + "=" * 60)
    print("  RetinaAI — Hospital Seed Script")
    print("=" * 60)

    hospital_ids: dict[str, str] = {}

    # ── Step 1: Create hospitals ────────────────────────────────────────────
    print("\n[1/4] Creating hospitals…")
    for h in HOSPITALS:
        existing = await db.hospitals.find_one({"name": h["name"]})
        if existing:
            hospital_ids[h["key"]] = str(existing["_id"])
            print(f"  ✓ Already exists: {h['name']}")
        else:
            result = await db.hospitals.insert_one({
                "name":       h["name"],
                "address":    h["address"],
                "created_at": datetime.utcnow(),
            })
            hospital_ids[h["key"]] = str(result.inserted_id)
            print(f"  + Created:        {h['name']}")

    # ── Step 2: Create hospital admins ──────────────────────────────────────
    print("\n[2/4] Creating hospital admins…")
    print(f"\n{'Hospital':<35} {'Email':<42} {'Password'}")
    print("-" * 100)
    for h in HOSPITALS:
        a   = h["admin"]
        hid = hospital_ids[h["key"]]

        existing = await db.users.find_one({"email": a["email"]})
        if existing:
            print(f"  {'(exists) '+h['name']:<33} {a['email']:<42} [password unchanged]")
        else:
            await db.users.insert_one({
                "name":            a["name"],
                "email":           a["email"],
                "hashed_password": _hash(a["password"]),
                "role":            "hospital_admin",
                "hospital_id":     hid,
                "assigned_by":     None,
                "is_active":       True,
                "created_at":      datetime.utcnow(),
                "updated_at":      datetime.utcnow(),
            })
            print(f"  {h['name']:<35} {a['email']:<42} {a['password']}")

    # ── Step 3: Create demo clinical staff for City Eye Hospital ───────────
    city_eye_hid = hospital_ids["city_eye"]
    print("\n[3/4] Creating demo clinical staff (City Eye Hospital)…")
    print(f"\n{'Name':<28} {'Email':<48} {'Role':<16} {'Password'}")
    print("-" * 110)
    for s in DEMO_STAFF:
        existing = await db.users.find_one({"email": s["email"]})
        if existing:
            print(f"  {'(exists) '+s['name']:<26} {s['email']:<48} {s['role']:<16}")
        else:
            await db.users.insert_one({
                "name":            s["name"],
                "email":           s["email"],
                "hashed_password": _hash(s["password"]),
                "role":            s["role"],
                "hospital_id":     city_eye_hid,
                "assigned_by":     None,       # seeded directly
                "is_active":       True,
                "created_at":      datetime.utcnow(),
                "updated_at":      datetime.utcnow(),
            })
            print(f"  {s['name']:<28} {s['email']:<48} {s['role']:<16} {s['password']}")

    # ── Step 4: Seed demo patients + scans for City Eye Hospital ───────────
    # Use the ophthalmologist as created_by
    opht = await db.users.find_one({
        "email": "ayesha.siddiqui@cityeyehospital.com"
    })
    if opht:
        opht_id = str(opht["_id"])
    else:
        # Fallback: use any user in city_eye hospital
        opht = await db.users.find_one({"hospital_id": city_eye_hid})
        opht_id = str(opht["_id"]) if opht else "seed"

    print(f"\n[4/4] Seeding demo patients + scans (City Eye Hospital)…")
    base_date = datetime.utcnow() - timedelta(days=120)

    for i, p in enumerate(DEMO_PATIENTS):
        existing_pat = await db.patients.find_one({
            "name":        p["name"],
            "hospital_id": city_eye_hid,
        })
        if existing_pat:
            print(f"  (exists) {p['name']}")
            continue

        created_at = base_date + timedelta(days=i * 8)

        pat_result = await db.patients.insert_one({
            "name":           p["name"],
            "age":            p["age"],
            "gender":         p["gender"],
            "blood_pressure": p["bp"],
            "blood_sugar":    float(p["sugar"]),
            "notes":          "Seeded demo record",
            "hospital_id":    city_eye_hid,
            "created_by":     opht_id,
            "created_at":     created_at,
            "updated_at":     created_at,
        })
        patient_id = str(pat_result.inserted_id)

        dr    = p["dr"]
        confs = [0.02] * 5
        confs[dr] = 0.82
        rem = 1.0 - 0.82 - 0.02 * 4
        confs[(dr + 1) % 5] += rem

        await db.scans.insert_one({
            "patient_id":          patient_id,
            "hospital_id":         city_eye_hid,
            "performed_by":        opht_id,
            "original_image_path": "seed_placeholder.jpg",
            "heatmap_image_path":  None,
            "dr_level":            dr,
            "dr_label":            DR_LABELS[dr],
            "confidence":          0.82,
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
        print(f"  + {p['name']:<22}  DR={DR_LABELS[dr]}")

    # ── Ensure indexes ──────────────────────────────────────────────────────
    await db.hospitals.create_index("name", unique=True)
    await db.users.create_index("email",       unique=True)
    await db.users.create_index("hospital_id")
    await db.patients.create_index("hospital_id")
    await db.scans.create_index([("patient_id", 1), ("created_at", -1)])
    await db.scans.create_index("hospital_id")

    client.close()

    print("\n" + "=" * 60)
    print("  SEED COMPLETE")
    print("=" * 60)
    print("""
Quick-start login credentials
──────────────────────────────────────────────────────────────
HOSPITAL ADMINS (manage staff only — no clinical access):
  City Eye Hospital      admin@cityeyehospital.com  / CityEye@2025
  Metro Retina Clinic    admin@metroretina.com       / MetroRetina@2025
  National Vision Centre admin@nationalvision.com   / NationalVision@2025
  Regional Eye Institute admin@regionaleye.com       / RegionalEye@2025

DEMO CLINICAL STAFF (City Eye Hospital — 15 pre-loaded patients):
  Dr. Ayesha Siddiqui  ayesha.siddiqui@cityeyehospital.com  / Staff@CityEye1  [Ophthalmologist]
  Dr. Bilal Farooq     bilal.farooq@cityeyehospital.com      / Staff@CityEye2  [Optometrist]
  Usman Tariq          usman.tariq@cityeyehospital.com       / Staff@CityEye3  [Technician]
  Dr. Hira Noor        hira.noor@cityeyehospital.com         / Staff@CityEye4  [Researcher]
──────────────────────────────────────────────────────────────
""")


if __name__ == "__main__":
    asyncio.run(seed())
