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
    # 1. Connect to MongoDB Atlas
    await connect_db()

    # 2. Ensure upload directories exist (Render ephemeral FS is fine for
    #    temp files — originals and heatmaps are uploaded to GridFS and
    #    then the local copies are deleted by the scan router).
    Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
    (Path(settings.UPLOAD_DIR) / "heatmaps").mkdir(parents=True, exist_ok=True)

    # 3. Eagerly load the DR classifier at startup rather than on the first
    #    scan request.  This ensures:
    #    a) Render's health-check GET /health passes before any scan is
    #       attempted (avoiding a 30-second cold-start timeout on first use).
    #    b) Any missing model file or import error is surfaced immediately
    #       in the build log, not silently at runtime.
    #    c) The GradCAM hooks are registered once and cached for all
    #       subsequent requests (see DRClassifier._init_gradcam).
    from app.routers.scans import get_classifier
    try:
        clf = get_classifier()
        if clf.model is not None:
            logger.info("DR classifier loaded at startup — model ready ✓")
        else:
            logger.warning(
                "DR classifier loaded but no PyTorch model found. "
                "Scans will fall back to Claude Vision API or demo mode."
            )
    except Exception as exc:
        logger.error(f"DR classifier startup failed: {exc}")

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
        "http://localhost",
        "http://localhost:80",
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
        "http://localhost:8001",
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
