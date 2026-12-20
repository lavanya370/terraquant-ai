from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.routes.analysis import router as analysis_router
from app.api.routes.auth import router as auth_router
from app.api.routes.health import router as health_router
from app.api.routes.locations import router as locations_router
from app.api.routes.ml import router as ml_router
from app.core.config import settings
from app.db.database import SessionLocal
from app.db.seed import init_db_and_seed


# Frontend production build directory
FRONTEND_DIST = (
    Path(__file__).resolve().parent.parent.parent
    / "frontend"
    / "dist"
)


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

    # CORS Configuration
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Backend API Routes
    application.include_router(health_router, prefix="/api")
    application.include_router(auth_router, prefix="/api")
    application.include_router(locations_router, prefix="/api")
    application.include_router(analysis_router, prefix="/api")
    application.include_router(ml_router, prefix="/api")

    # Serve Frontend Assets
    assets_directory = FRONTEND_DIST / "assets"

    if assets_directory.is_dir():
        application.mount(
            "/assets",
            StaticFiles(directory=assets_directory),
            name="assets",
        )

    # Main Frontend Page
    @application.get("/", include_in_schema=False)
    async def root():

        index_file = FRONTEND_DIST / "index.html"

        if index_file.is_file():
            return FileResponse(index_file)

        return {
            "service": settings.app_name,
            "tagline": "Predict Pollution. Prevent Destruction.",
            "health": "/api/health",
            "docs": "/docs",
            "error": "Frontend build not found",
        }

    # React Router Support
    @application.get("/{full_path:path}", include_in_schema=False)
    async def serve_frontend(full_path: str):

        if full_path.startswith("api/"):
            raise HTTPException(
                status_code=404,
                detail="API endpoint not found",
            )

        frontend_root = FRONTEND_DIST.resolve()
        requested_file = (
            FRONTEND_DIST / full_path
        ).resolve()

        if (
            requested_file != frontend_root
            and frontend_root not in requested_file.parents
        ):
            raise HTTPException(
                status_code=404,
                detail="Not Found",
            )

        if requested_file.is_file():
            return FileResponse(requested_file)

        index_file = FRONTEND_DIST / "index.html"

        if index_file.is_file():
            return FileResponse(index_file)

        raise HTTPException(
            status_code=404,
            detail="Frontend not built",
        )

    return application


app = create_app()
