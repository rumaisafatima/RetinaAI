# RetinaAI

**A multi-hospital clinical AI platform for diabetic retinopathy screening.**

Upload a retinal fundus image → get a 5-class DR grading with a Grad-CAM heatmap, confidence scores, and a structured clinical report — all within a single web session.

---

## Screenshots

![1](screenshots/1.png)
![2](screenshots/2.png)
![3](screenshots/3.png)
![4](screenshots/4.png)
![5](screenshots/5.png)
![6](screenshots/6.png)
![7](screenshots/7.png)
![8](screenshots/8.png)
![9](screenshots/9.png)
![10](screenshots/10.png)
![11](screenshots/11.png)
![12](screenshots/12.png)
![13](screenshots/13.png)
![14](screenshots/14.png)
![15](screenshots/15.png)
![16](screenshots/16.png)
![17](screenshots/17.jpg)

---

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Setup & Installation](#setup--installation)
  - [1. Backend (FastAPI)](#1-backend-fastapi)
  - [2. Frontend (React + Vite)](#2-frontend-react--vite)
  - [3. ML Training (Optional)](#3-ml-training-optional)
- [Environment Variables](#environment-variables)
- [Running the App](#running-the-app)
- [API Reference](#api-reference)
- [User Roles](#user-roles)
- [ML Pipeline](#ml-pipeline)
- [Security Notes](#security-notes)

---

## Overview

RetinaAI is a full-stack diabetic retinopathy (DR) screening system built for hospital networks. A clinician uploads a fundus photograph, and the platform:

1. Classifies the image into one of five DR severity levels (No DR → Proliferative DR) using a ResNet-50 fine-tuned with self-supervised learning (BYOL).
2. Generates a Grad-CAM heatmap highlighting the lesion regions that influenced the prediction.
3. Produces a structured clinical report with findings, recommendations, and a blindness risk percentage.
4. Stores all scan history per patient, scoped by hospital — no cross-hospital data leakage.

The system supports four predefined hospitals with full role-based access control (RBAC): ophthalmologists, optometrists, technicians, researchers, and hospital admins.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite, React Router v7, Recharts |
| Backend | FastAPI (Python 3.11), Uvicorn, Motor (async MongoDB) |
| Database | MongoDB Atlas (cloud-hosted) |
| Auth | JWT (HS256, 24h expiry) + bcrypt |
| AI Model | PyTorch ResNet-50, SSL pre-trained via BYOL |
| Explainability | Grad-CAM (pytorch-grad-cam) |
| Containerisation | Docker + Docker Compose (backend only) |
| Report generation | ReportLab |
| Notifications | Anthropic API (claude), httpx (Resend email) |

---

## Project Structure

```
RetinaAI/
├── frontend/                   # React SPA (Vite)
│   ├── src/
│   │   ├── App.jsx             # Root router + auth guard
│   │   ├── api.js              # Centralised HTTP client
│   │   ├── theme.js            # Design tokens + global CSS
│   │   ├── icons.jsx           # Inline SVG icon library
│   │   ├── components/
│   │   │   ├── Shell.jsx       # Sidebar + top bar
│   │   │   └── ui.jsx          # Shared UI components
│   │   └── pages/              # One file per screen
│   ├── package.json
│   └── vite.config.js
│
├── retina_backend/             # FastAPI backend
│   ├── main.py                 # App factory, CORS, router mounts
│   ├── run.py                  # Dev server entry point
│   ├── seed_hospitals.py       # Idempotent hospital + admin seed script
│   ├── seed_db.py              # Additional seed data
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── docker-compose.yml
│   ├── .env                    # Local secrets (NOT committed)
│   ├── app/
│   │   ├── core/               # database.py, security.py, config.py
│   │   ├── models/             # Pydantic v2 models
│   │   ├── schemas/            # Request / response schemas
│   │   ├── routers/            # auth, patients, scans, dashboard, admin, reports, notifications
│   │   └── services/           # classifier.py (PyTorch + Grad-CAM)
│   ├── models/
│   │   └── dr_classifier_ssl/  # PyTorch model weights (not committed)
│   └── uploads/                # Fundus images + Grad-CAM heatmaps (not committed)
│
├── ml/                         # ML training pipeline
│   ├── src/
│   │   ├── byol.py             # BYOL self-supervised pre-training
│   │   ├── train_byol.py       # BYOL training loop
│   │   ├── train_classifier.py # Supervised fine-tuning
│   │   ├── data.py             # Dataset + DataLoader utilities
│   │   ├── transforms.py       # Image augmentation pipelines
│   │   ├── gradcam.py          # Grad-CAM implementation
│   │   ├── eval_metrics.py     # Kappa, AUC, confusion matrix
│   │   ├── pseudo_label.py     # Pseudo-labelling for semi-supervised training
│   │   └── clinical/           # Clinical evaluation utilities
│   └── notebooks/              # Jupyter notebooks for each pipeline stage
│       ├── byol_pretrain.ipynb
│       ├── finetune_and_eval.ipynb
│       ├── inference_gradcam.ipynb
│       ├── preprocess_and_augment.ipynb
│       ├── pseudo_label_and_retrain.ipynb
│       └── streamlit_demo.ipynb
│
├── dr_classifier_baseline/     # Baseline model artifacts (pickle)
├── screenshots/                # UI screenshots for README
├── RetinaAI_Complete.jsx       # Legacy monolithic prototype (superseded)
├── ARCHITECTURE.md             # Detailed architecture + industry standards assessment
└── README.md                   # This file
```

---

## Prerequisites

- **Python 3.11+**
- **Node.js 18+** and **npm**
- **MongoDB Atlas** account (free tier works; get a connection URI)
- **Git**
- (Optional) Docker + Docker Compose for containerised backend

---

## Setup & Installation

### 1. Backend (FastAPI)

```bash
cd retina_backend

# Create and activate a virtual environment
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables (see section below)
cp .env.example .env            # then fill in your values

# Seed the database with hospitals and default admin accounts
python seed_hospitals.py

# Start the development server
python run.py
# → API available at http://localhost:8000
# → Interactive docs at http://localhost:8000/docs
```

**Or with Docker:**

```bash
cd retina_backend
docker-compose up --build
```

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
# → App available at http://localhost:5173
```

### 3. ML Training (Optional)

The trained model weights are not committed to the repository (see `.gitignore`). To retrain from scratch:

```bash
cd ml

# Install ML dependencies
pip install torch torchvision Pillow numpy opencv-python grad-cam jupyter

# Place your fundus dataset in ml/dataset/ (not committed)
# Then run notebooks in order:
# 1. preprocess_and_augment.ipynb
# 2. byol_pretrain.ipynb
# 3. finetune_and_eval.ipynb
# 4. inference_gradcam.ipynb
```

Trained weights go in `retina_backend/models/dr_classifier_ssl/` (also not committed).

---

## Environment Variables

Create `retina_backend/.env` with the following:

```env
# MongoDB Atlas connection string
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority

# JWT signing secret — use a long random string
JWT_SECRET=your-super-secret-key-here

# CORS — set to your frontend origin
FRONTEND_ORIGIN=http://localhost:5173

# App environment
APP_ENV=development

# Anthropic API key (for AI-generated report summaries)
ANTHROPIC_API_KEY=sk-ant-...

# Resend API key (for email notifications)
RESEND_API_KEY=re_...

# Upload directories (defaults work out of the box)
UPLOAD_DIR=uploads
```

> **Never commit `.env` to version control.** It is already in `.gitignore`.

---

## Running the App

| Service | Command | URL |
|---|---|---|
| Backend | `cd retina_backend && python run.py` | http://localhost:8000 |
| API Docs | *(auto-generated)* | http://localhost:8000/docs |
| Frontend | `cd frontend && npm run dev` | http://localhost:5173 |

Default seeded admin credentials are printed by `seed_hospitals.py` when you first run it.

---

## API Reference

All routes are prefixed with `/api`.

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/auth/login` | Public | Email + password → JWT |
| GET | `/auth/me` | Auth | Current user profile |
| PATCH | `/auth/me` | Auth | Update own display name |
| GET | `/dashboard` | Clinical | Aggregated stats for own hospital |
| GET | `/patients` | Clinical | List patients (hospital-scoped) |
| POST | `/patients` | Ophthal / Optom | Create patient |
| GET | `/patients/{id}` | Clinical | Patient detail |
| DELETE | `/patients/{id}` | Ophthal / Optom | Delete patient + scans |
| POST | `/scans/analyze` | Scanner roles | Upload image → classify → save |
| GET | `/scans/patient/{id}` | Clinical | All scans for a patient |
| GET | `/admin/hospital` | Hospital Admin | Own hospital info |
| GET | `/admin/users` | Hospital Admin | Staff list |
| POST | `/admin/users` | Hospital Admin | Create staff account |
| PATCH | `/admin/users/{id}` | Hospital Admin | Toggle active / update role |
| PATCH | `/admin/users/{id}/reset-password` | Hospital Admin | Force reset password |

Full interactive documentation with request/response schemas is available at `/docs` (Swagger UI) and `/redoc`.

---

## User Roles

| Role | Permissions |
|---|---|
| `ophthalmologist` | Full clinical access: create patients, perform scans, validate reports |
| `optometrist` | Same as ophthalmologist |
| `technician` | Perform scans; cannot create/delete patients |
| `researcher` | Read-only access to de-identified data |
| `hospital_admin` | Manage staff accounts for own hospital; no clinical scan access |

All data is scoped to the user's `hospital_id` — cross-hospital access is impossible at the API level.

---

## ML Pipeline

The AI model is a **ResNet-50** fine-tuned in two stages:

1. **Self-supervised pre-training (BYOL):** The backbone is trained on unlabelled fundus images using Bootstrap Your Own Latent (BYOL) to learn robust visual representations without labels.
2. **Supervised fine-tuning:** The pre-trained backbone is fine-tuned on labelled DR grades using a 5-class cross-entropy loss with heavy augmentation and pseudo-labelling for semi-supervised extension.
3. **Inference + Grad-CAM:** At prediction time, the model outputs a 5-class softmax distribution. Grad-CAM runs on the final convolutional layer, producing a heatmap overlay that highlights lesion regions (microaneurysms, haemorrhages, exudates).

DR severity levels follow the **International Clinical DR Scale**:

| Level | Label |
|---|---|
| 0 | No DR |
| 1 | Mild NPDR |
| 2 | Moderate NPDR |
| 3 | Severe NPDR |
| 4 | Proliferative DR (PDR) |

---

## Security Notes

- Passwords are hashed with bcrypt (cost factor 12).
- JWTs are HS256-signed with a 24-hour expiry.
- Every database query is filtered by `hospital_id` from the JWT — no cross-hospital leakage.
- Role enforcement is done via FastAPI dependency injection on every protected route.
- For production deployment, move JWT storage from `localStorage` to `httpOnly` cookies and add TLS termination. See `ARCHITECTURE.md` for a full pre-deployment checklist.

---

*RetinaAI v3.0.0 · Built with PyTorch, FastAPI, and React*
