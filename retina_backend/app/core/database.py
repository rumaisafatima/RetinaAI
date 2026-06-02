from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorGridFSBucket
from app.core.config import get_settings
import logging

logger   = logging.getLogger(__name__)
settings = get_settings()

# ── Singleton client ───────────────────────────────────────────────────────
client: AsyncIOMotorClient = None


def get_client() -> AsyncIOMotorClient:
    return client


def get_db():
    return client[settings.MONGO_DB]


# ── Collections ────────────────────────────────────────────────────────────
def hospitals_col():
    return get_db()["hospitals"]


def users_col():
    return get_db()["users"]


def patients_col():
    return get_db()["patients"]


def scans_col():
    return get_db()["scans"]


def get_gridfs() -> AsyncIOMotorGridFSBucket:
    """GridFS bucket for storing scan images in MongoDB Atlas."""
    return AsyncIOMotorGridFSBucket(get_db(), bucket_name="scan_images")


# ── Lifecycle ──────────────────────────────────────────────────────────────
async def connect_db():
    global client
    logger.info("Connecting to MongoDB…")
    client = AsyncIOMotorClient(settings.MONGO_URI)
    await client.admin.command("ping")
    logger.info(f"Connected to MongoDB: {settings.MONGO_DB}")

    # Indexes
    await hospitals_col().create_index("name", unique=True)
    await users_col().create_index("email", unique=True)
    await users_col().create_index("hospital_id")
    await patients_col().create_index("hospital_id")
    await patients_col().create_index("created_by")
    await scans_col().create_index([("patient_id", 1), ("created_at", -1)])
    await scans_col().create_index("hospital_id")
    await get_db()["rate_limits"].create_index("created_at", expireAfterSeconds=600)
    logger.info("Indexes ensured.")


async def close_db():
    global client
    if client:
        client.close()
        logger.info("MongoDB connection closed.")
