from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from pathlib import Path
import logging

from app.core.config import get_settings
from app.core.database import connect_db, close_db
from app.routers import auth, patients, scans, dashboard, admin
from app.routers import notifications, reports

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s — %(message)s",
)
logger   = logging.getLogger(__name__)
settings = get_settings()


# ── Lifespan ───────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
    (Path(settings.UPLOAD_DIR) / "heatmaps").mkdir(parents=True, exist_ok=True)
    logger.info("RetinaAI backend ready.")
    yield
    await close_db()
    logger.info("RetinaAI backend shut down.")


# ── App ────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="RetinaAI — Multi-Hospital DR Detection API",
    description=(
        "FastAPI backend for diabetic retinopathy screening.\n"
        "Multi-tenant RBAC: Hospital Admin → Ophthalmologist / Optometrist / Technician / Researcher."
    ),
    version="3.0.0",
    lifespan=lifespan,
)

# ── CORS ───────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_ORIGIN,
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ────────────────────────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(patients.router)
app.include_router(scans.router)
app.include_router(dashboard.router)
app.include_router(notifications.router)
app.include_router(reports.router)

# ── Create upload directories ──────────────────────────────────────────────
uploads_path = Path(settings.UPLOAD_DIR)
uploads_path.mkdir(parents=True, exist_ok=True)



# ── Health check ───────────────────────────────────────────────────────────
@app.get("/health", tags=["Health"])
async def health():
    return {
        "status":  "ok",
        "version": "3.0.0",
        "env":     settings.APP_ENV,
    }
