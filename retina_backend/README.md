# RetinaAI — FastAPI + MongoDB Backend

Full backend for the RetinaAI Diabetic Retinopathy Detection system.  
Connects to your PyTorch `.pth` model for inference and Grad-CAM heatmap generation,
with Claude Vision API as an automatic fallback when no model file is present.

---

## Project Structure

```
retina_backend/
├── app/
│   ├── main.py                  # FastAPI app, CORS, lifespan
│   ├── core/
│   │   ├── config.py            # Pydantic settings (.env loader)
│   │   ├── database.py          # Motor async MongoDB client + indexes
│   │   └── security.py          # JWT, bcrypt, current_user dependency
│   ├── models/
│   │   ├── user.py              # MongoDB user document model
│   │   ├── patient.py           # MongoDB patient document model
│   │   └── scan.py              # MongoDB scan document model
│   ├── schemas/
│   │   ├── auth.py              # Register / Login / UserOut schemas
│   │   ├── patient.py           # PatientCreate / PatientOut schemas
│   │   └── scan.py              # ScanOut / DashboardStats schemas
│   ├── services/
│   │   └── dr_classifier.py     # PyTorch inference + Grad-CAM + Claude fallback
│   └── routers/
│       ├── auth.py              # /api/auth/*
│       ├── patients.py          # /api/patients/*
│       ├── scans.py             # /api/scans/*
│       └── dashboard.py         # /api/dashboard
├── models/                      # ← Place your dr_model.pth here
├── uploads/                     # Auto-created — original + heatmap images
│   └── heatmaps/
├── run.py                       # Dev server launcher
├── seed_db.py                   # Populate DB with 15 demo patients
├── Dockerfile
├── docker-compose.yml           # MongoDB + Mongo Express + API
├── requirements.txt
└── .env.example                 # Copy to .env and fill in values
```

---

## Quick Start (Local)

### 1. Prerequisites

- Python 3.11+
- MongoDB running locally (`mongod`) **or** use Docker Compose
- (Optional) CUDA-capable GPU for faster PyTorch inference

### 2. Clone & install

```bash
cd retina_backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 3. Configure environment

```bash
cp .env.example .env
# Edit .env and set:
#   MONGO_URI, SECRET_KEY, ANTHROPIC_API_KEY (if no .pth model)
```

### 4. Add your model

Place your PyTorch checkpoint at:
```
models/dr_model.pth
```
The classifier expects a **ResNet-50** backbone with a 5-class output head.  
If you trained on a different architecture, edit `_try_load_pytorch()` in  
`app/services/dr_classifier.py` and swap `models.resnet50`.

### 5. Seed the database (optional)

```bash
python seed_db.py
# Creates demo@retinaai.com / demo1234 with 15 patients
```

### 6. Run the server

```bash
python run.py
# or
uvicorn app.main:app --reload --port 8000
```

Open the interactive docs:  
- **Swagger UI** → http://localhost:8000/docs  
- **ReDoc**       → http://localhost:8000/redoc

---

## Quick Start (Docker)

```bash
# 1. Copy env file
cp .env.example .env
# 2. Set SECRET_KEY and ANTHROPIC_API_KEY in .env

# 3. Build and start all services
docker-compose up --build

# 4. Seed the database (optional, separate terminal)
docker-compose exec api python seed_db.py
```

Services:
| Service       | URL                      |
|---------------|--------------------------|
| FastAPI API   | http://localhost:8000    |
| Swagger Docs  | http://localhost:8000/docs |
| Mongo Express | http://localhost:8081    |

---

## API Reference

### Auth  `/api/auth`

| Method | Endpoint         | Description              | Auth |
|--------|------------------|--------------------------|------|
| POST   | `/register`      | Create account           | No   |
| POST   | `/login`         | Get JWT token            | No   |
| GET    | `/me`            | Get current user profile | Yes  |
| PATCH  | `/me`            | Update profile           | Yes  |

**Register request:**
```json
{
  "name": "Dr. Jane Smith",
  "email": "jane@hospital.com",
  "password": "secure123",
  "role": "Ophthalmologist",
  "hospital": "City Eye Clinic"
}
```

**Login response:**
```json
{
  "access_token": "eyJhbGci...",
  "token_type": "bearer",
  "user": { "id": "...", "name": "...", "email": "...", "role": "..." }
}
```

---

### Patients  `/api/patients`

| Method | Endpoint           | Description                  | Auth |
|--------|--------------------|------------------------------|------|
| GET    | `/`                | List all patients (+ filters)| Yes  |
| POST   | `/`                | Create patient record        | Yes  |
| GET    | `/{id}`            | Get single patient           | Yes  |
| PATCH  | `/{id}`            | Update patient               | Yes  |
| DELETE | `/{id}`            | Delete patient + scans       | Yes  |

Query params: `?q=name_search&dr_level=2&skip=0&limit=50`

---

### Scans  `/api/scans`

| Method | Endpoint                    | Description                    | Auth |
|--------|-----------------------------|--------------------------------|------|
| POST   | `/analyze`                  | Upload image → classify → save | Yes  |
| GET    | `/patient/{patient_id}`     | All scans for a patient        | Yes  |
| GET    | `/{scan_id}`                | Single scan result             | Yes  |
| DELETE | `/{scan_id}`                | Delete scan + image files      | Yes  |
| GET    | `/image/{filename}`         | Serve original image           | No   |
| GET    | `/image/heatmaps/{filename}`| Serve Grad-CAM heatmap         | No   |

**Analyze (multipart/form-data):**
```
POST /api/scans/analyze
Content-Type: multipart/form-data

patient_id: <patient_id>
file:       <image file>
```

**Scan response:**
```json
{
  "id": "...",
  "patient_id": "...",
  "dr_level": 2,
  "dr_label": "Moderate DR",
  "confidence": 0.847,
  "confidences": [0.04, 0.07, 0.847, 0.03, 0.013],
  "findings": "Moderate NPDR...",
  "recommendation": "Refer to ophthalmologist within 3 months.",
  "lesions": ["Microaneurysms", "Hard exudates"],
  "blindness_risk_pct": 42,
  "risk_label": "Moderate",
  "heatmap_image_url": "http://localhost:8000/api/scans/image/heatmaps/heatmap_abc123.jpg",
  "classifier": "pytorch",
  "created_at": "2025-04-19T10:23:00"
}
```

---

### Dashboard  `/api/dashboard`

| Method | Endpoint | Description               | Auth |
|--------|----------|---------------------------|------|
| GET    | `/`      | Aggregated analytics data | Yes  |

Returns: total patients, total scans, DR distribution, risk groups,
avg blood sugar, avg age, recent scans, monthly trend.

---

## Frontend Integration

Update your React app to call the backend instead of localStorage.  
Use `Authorization: Bearer <token>` on all protected requests.

```javascript
// Example: analyze a scan
const formData = new FormData();
formData.append("patient_id", patientId);
formData.append("file", imageFile);

const res = await fetch("http://localhost:8000/api/scans/analyze", {
  method: "POST",
  headers: { "Authorization": `Bearer ${token}` },
  body: formData,
});
const result = await res.json();
```

---

## MongoDB Collections

| Collection | Purpose                        |
|------------|--------------------------------|
| `users`    | Doctor accounts + hashed passwords |
| `patients` | Patient demographic records    |
| `scans`    | DR scan results + image paths  |

---

## DR Classification Scale

| Level | Label            | Blindness Risk |
|-------|------------------|----------------|
| 0     | No DR            | 3%             |
| 1     | Mild DR          | 18%            |
| 2     | Moderate DR      | 42%            |
| 3     | Severe DR        | 68%            |
| 4     | Proliferative DR | 93%            |

---

## Classifier Priority

```
1. PyTorch .pth model  →  if models/dr_model.pth exists
      └── ResNet-50 inference + real Grad-CAM (pytorch-grad-cam)
2. Claude Vision API   →  fallback if no model file
      └── Multimodal image analysis, no heatmap generated
```

---

## Security Notes

- Passwords hashed with **bcrypt** (passlib)
- Auth via **JWT** (python-jose), 24-hour expiry
- All patient/scan routes are **user-scoped** — doctors only see their own data
- Change `SECRET_KEY` in `.env` before deploying to production
- Use HTTPS in production (put behind Nginx or a reverse proxy)
