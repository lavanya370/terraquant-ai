from functools import lru_cache
import json
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.ml.air_pipeline import get_air_model_status, predict_air_pm25
from app.ml.pipeline import get_model_status, predict_groundwater_tds

router = APIRouter(tags=["Verified Data & ML Prediction"])

PROJECT_ROOT = Path(__file__).resolve().parents[4]
PROCESSED_DIR = PROJECT_ROOT / "datasets" / "processed"
TN_GW_CSV = PROCESSED_DIR / "tn_groundwater_verified.csv"
CPCB_SW_CSV = PROCESSED_DIR / "tn_cpcb_surface_water_verified.csv"
MANIFEST_JSON = PROCESSED_DIR / "ingestion_manifest.json"


class GroundwaterPredictionRequest(BaseModel):
    ph: float | None = Field(default=None, ge=0, le=14)
    nitrate_mg_l: float | None = Field(default=None, ge=0)
    fluoride_mg_l: float | None = Field(default=None, ge=0)
    chloride_mg_l: float | None = Field(default=None, ge=0)
    sulphate_mg_l: float | None = Field(default=None, ge=0)
    total_hardness_mg_l: float | None = Field(default=None, ge=0)
    calcium_mg_l: float | None = Field(default=None, ge=0)
    magnesium_mg_l: float | None = Field(default=None, ge=0)
    sodium_mg_l: float | None = Field(default=None, ge=0)
    potassium_mg_l: float | None = Field(default=None, ge=0)


@lru_cache(maxsize=2)
def _load_csv_cached(path_str: str) -> pd.DataFrame:
    return pd.read_csv(path_str)


class AirPm25PredictionRequest(BaseModel):
    no2: float | None = Field(default=None, ge=0)
    so2: float | None = Field(default=None, ge=0)
    co: float | None = Field(default=None, ge=0)
    o3: float | None = Field(default=None, ge=0)
    nh3: float | None = Field(default=None, ge=0)
    at_c: float | None = Field(default=None)
    rh_pct: float | None = Field(default=None, ge=0, le=100)
    ws_ms: float | None = Field(default=None, ge=0)
    bp_mmhg: float | None = Field(default=None, ge=0)
    month: int = Field(default=6, ge=1, le=12)
    dayofyear: int = Field(default=160, ge=1, le=366)


@router.get("/ml/status", summary="Trained ML model metadata and evaluation metrics")
async def ml_status() -> dict:
    return get_model_status()


@router.post("/ml/predict", summary="Predict groundwater TDS (mg/L) using validated ML model")
async def ml_predict(body: GroundwaterPredictionRequest) -> dict:
    try:
        return predict_groundwater_tds(body.model_dump())
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/ml/air/status", summary="Trained Air PM2.5 ML model metadata and evaluation metrics")
async def ml_air_status() -> dict:
    return get_air_model_status()


@router.post("/ml/air/predict", summary="Predict ambient PM2.5 (µg/m³) using validated CPCB ML model")
async def ml_air_predict(body: AirPm25PredictionRequest) -> dict:
    try:
        return predict_air_pm25(body.model_dump())
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/datasets/verified/summary", summary="Verified government dataset ingestion manifest")
async def verified_summary() -> dict:
    if not MANIFEST_JSON.exists():
        return {"available": False, "datasets": []}
    return {"available": True, **json.loads(MANIFEST_JSON.read_text(encoding="utf-8"))}


@router.get("/datasets/verified/water", summary="Query real NWDP Tamil Nadu groundwater & CPCB water records")
async def verified_water(
    district: str | None = Query(default=None),
    taluk: str | None = Query(default=None),
    limit: int = Query(default=40, ge=1, le=200),
) -> dict:
    gw_rows: list[dict] = []
    cpcb_rows: list[dict] = []

    if TN_GW_CSV.exists():
        df = _load_csv_cached(str(TN_GW_CSV)).copy()
        if district:
            df = df[df["district"].fillna("").str.lower() == district.strip().lower()]
        if taluk:
            df = df[df["taluk"].fillna("").str.lower().str.contains(taluk.strip().lower(), na=False)]
        gw_rows = (
            df.head(limit)
            .where(pd.notna(df.head(limit)), None)
            .to_dict(orient="records")
        )
        gw_total = int(len(df))
    else:
        gw_total = 0

    if CPCB_SW_CSV.exists():
        cdf = _load_csv_cached(str(CPCB_SW_CSV)).copy()
        if district:
            cdf = cdf[cdf["district"].fillna("").str.lower() == district.strip().lower()]
        if taluk:
            cdf = cdf[cdf["taluk"].fillna("").str.lower().str.contains(taluk.strip().lower(), na=False)]
        cpcb_rows = (
            cdf.head(limit)
            .where(pd.notna(cdf.head(limit)), None)
            .to_dict(orient="records")
        )
        cpcb_total = int(len(cdf))
    else:
        cpcb_total = 0

    return {
        "filters": {"district": district, "taluk": taluk},
        "groundwater": {
            "totalMatched": gw_total,
            "returned": len(gw_rows),
            "source": "NWDP / Tamil Nadu SW GW Groundwater Quality (1972-2025)",
            "dataOrigin": "public_verified",
            "records": gw_rows,
        },
        "cpcbSurfaceWater": {
            "totalMatched": cpcb_total,
            "returned": len(cpcb_rows),
            "source": "CPCB Surface Water Quality (NWDP, 2021)",
            "dataOrigin": "public_verified",
            "records": cpcb_rows,
        },
    }
