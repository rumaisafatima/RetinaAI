from pydantic_settings import BaseSettings
from pathlib import Path
import os
from dotenv import load_dotenv

# Load .env from the retina_backend directory explicitly
_env_path = Path(__file__).resolve().parent.parent.parent / ".env"
load_dotenv(_env_path, override=True)


class Settings(BaseSettings):
    # MongoDB
    MONGO_URI: str = "mongodb://localhost:27017"
    MONGO_DB: str = "retinaai"

    # JWT
    SECRET_KEY: str = "changeme_in_production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours

    # Anthropic fallback
    ANTHROPIC_API_KEY: str = ""

    # PyTorch model
    MODEL_PATH: str = "models/dr_classifier_ssl"
    MODEL_NUM_CLASSES: int = 5

    # File storage
    UPLOAD_DIR: str = "uploads"
    MAX_FILE_SIZE_MB: int = 10

    # App
    APP_ENV: str = "development"
    FRONTEND_ORIGIN: str = "http://localhost:5173"

    # Email — Resend transactional API (https://resend.com)
    RESEND_API_KEY: str = ""
    FROM_EMAIL: str = "onboarding@resend.dev"

    class Config:
        env_file = str(_env_path)
        case_sensitive = True


def get_settings() -> Settings:
    return Settings()
