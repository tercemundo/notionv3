import os
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.api.api import api_router

logging.basicConfig(filename="backend.log", level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Notion Clone API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5180", "http://127.0.0.1:5180", "http://localhost:5181", "http://127.0.0.1:5181"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs("uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

app.include_router(api_router)


@app.on_event("startup")
def startup():
    import alembic.config
    import alembic.command
    alembic_cfg = alembic.config.Config("alembic.ini")
    try:
        alembic.command.upgrade(alembic_cfg, "head")
        logger.info("Migrations applied successfully")
    except Exception as e:
        logger.warning(f"Migrations already up to date or error: {e}")

    from app.db.seed import seed_users
    seed_users()

    logger.info("Backend started successfully")


@app.get("/health")
def health():
    return {"status": "ok"}
