import json
from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.config import PROJECT_ROOT, settings
from app.db.database import get_db, get_db_engine_label
from app.db.models import (
    AirMeasurement,
    Location,
    SoilMeasurement,
    VerifiedAirRecord,
    VerifiedSoilRecord,
    VerifiedWaterRecord,
    WaterMeasurement,
)
from app.schemas.health import HealthResponse

router = APIRouter(tags=["Server Status"])


def _count_real_files(subdir: str) -> int:
    target = PROJECT_ROOT / "datasets" / subdir
    if not target.exists():
        return 0
    return sum(1 for p in target.rglob("*") if p.is_file() and p.name != ".gitkeep")


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Backend server status check",
    description="Technical server status endpoint used solely to verify that the FastAPI backend is running.",
)
async def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.environment,
        timestamp=datetime.now(timezone.utc),
    )


@router.get(
    "/system/status",
    summary="System database, dataset, model, and authentication configuration status",
)
async def system_status(db: Session = Depends(get_db)) -> dict:
    db_info = get_db_engine_label()
    model_files = [
        p.name
        for p in (PROJECT_ROOT / "models").glob("*")
        if p.is_file() and p.suffix.lower() in {".joblib", ".pkl", ".onnx"}
    ]
    return {
        "apiVersion": settings.app_version,
        "environment": settings.environment,
        "database": {
            **db_info,
            "locationCount": db.query(Location).count(),
            "waterMeasurementCount": db.query(WaterMeasurement).count(),
            "soilMeasurementCount": db.query(SoilMeasurement).count(),
            "airMeasurementCount": db.query(AirMeasurement).count(),
            "verifiedWaterRecordCount": db.query(VerifiedWaterRecord).count(),
            "verifiedSoilRecordCount": db.query(VerifiedSoilRecord).count(),
            "verifiedAirRecordCount": db.query(VerifiedAirRecord).count(),
        },
        "datasets": {
            "rawFileCount": _count_real_files("raw"),
            "processedFileCount": _count_real_files("processed"),
            "sampleFileCount": _count_real_files("sample"),
            "verifiedRealDataIntegrated": (
                _count_real_files("raw") > 0 or _count_real_files("processed") > 0
            ),
        },
        "mlModels": {
            "trainedModelCount": len(model_files),
            "trainedModelAvailable": len(model_files) > 0,
            "plannedAlgorithms": ["Random Forest", "XGBoost"],
        },
        "authentication": {
            "googleOAuthConfigured": settings.google_oauth_configured,
            "microsoftOAuthConfigured": settings.microsoft_oauth_configured,
            "emailAuthConfigured": True,
        },
    }


@router.get(
    "/system/activity",
    summary="Real verified data ingestion and latest monitoring activity log",
)
async def system_activity(db: Session = Depends(get_db)) -> dict:
    items: list[dict] = []
    manifest_path = PROJECT_ROOT / "datasets" / "processed" / "ingestion_manifest.json"
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        summary = manifest.get("databaseSummary", {})
        items.append(
            {
                "id": "ingest-latest",
                "title": "Verified Government Datasets Loaded",
                "detail": (
                    f"{summary.get('verifiedWaterRecords', 0):,} water stations & "
                    f"{summary.get('verifiedAirRecords', 0):,} daily CPCB air records active in DB."
                ),
                "timestamp": manifest.get("ingestedAt"),
                "origin": "public_verified",
            }
        )

    latest_air = (
        db.query(VerifiedAirRecord)
        .order_by(desc(VerifiedAirRecord.sampled_date))
        .first()
    )
    if latest_air:
        items.append(
            {
                "id": f"air-{latest_air.id}",
                "title": f"Latest CPCB Air Record ({latest_air.district})",
                "detail": (
                    f"{latest_air.station_name} · {latest_air.sampled_date} · "
                    f"PM2.5: {latest_air.pm25 if latest_air.pm25 is not None else '—'} µg/m³ · "
                    f"AQI: {latest_air.cpcb_aqi if latest_air.cpcb_aqi is not None else '—'}"
                ),
                "timestamp": latest_air.sampled_date,
                "origin": "public_verified",
            }
        )

    latest_water = (
        db.query(VerifiedWaterRecord)
        .filter(VerifiedWaterRecord.sampled_date.isnot(None))
        .order_by(desc(VerifiedWaterRecord.sampled_date))
        .first()
    )
    if latest_water:
        items.append(
            {
                "id": f"water-{latest_water.id}",
                "title": f"Latest Verified Water Station ({latest_water.district})",
                "detail": (
                    f"{latest_water.station_name} · {latest_water.sampled_date} · "
                    f"{latest_water.source_key.upper()}"
                ),
                "timestamp": latest_water.sampled_date,
                "origin": "public_verified",
            }
        )

    for meta_name in ("model_metadata.json", "air_model_metadata.json"):
        mpath = PROJECT_ROOT / "models" / meta_name
        if mpath.exists():
            m = json.loads(mpath.read_text(encoding="utf-8"))
            items.append(
                {
                    "id": f"ml-{m.get('target')}",
                    "title": f"ML Model Active: {m.get('modelName')} ({m.get('target')})",
                    "detail": (
                        f"Trained on {m.get('totalRowsUsed', 0):,} real records · "
                        f"Held-out R²={m.get('selectedMetrics', {}).get('r2')}"
                    ),
                    "timestamp": m.get("trainedAt"),
                    "origin": "ml_model",
                }
            )

    return {"items": items}
