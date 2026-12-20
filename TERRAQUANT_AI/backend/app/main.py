from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.analysis import router as analysis_router
from app.api.routes.auth import router as auth_router
from app.api.routes.health import router as health_router
from app.api.routes.locations import router as locations_router
from app.api.routes.ml import router as ml_router
from app.core.config import settings
from app.db.database import SessionLocal
from app.db.seed import init_db_and_seed


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db = SessionLocal()
    try:
        init_db_and_seed(db)
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    application = FastAPI(
        title=settings.app_name,
        description=(
            "AI-Powered Global Environmental Pollution Intelligence & "
            "Prediction System — Predict Pollution. Prevent Destruction."
        ),
        version=settings.app_version,
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(health_router, prefix="/api")
    application.include_router(auth_router, prefix="/api")
    application.include_router(locations_router, prefix="/api")
    application.include_router(analysis_router, prefix="/api")
    application.include_router(ml_router, prefix="/api")

    @application.get("/", tags=["Root"])
    async def root() -> dict[str, str]:
        return {
            "service": settings.app_name,
            "tagline": "Predict Pollution. Prevent Destruction.",
            "health": "/api/health",
            "docs": "/docs",
        }

    return application


app = create_app()
