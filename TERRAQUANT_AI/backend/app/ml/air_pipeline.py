"""Validated ML pipeline for Tamil Nadu ambient PM2.5 prediction (CPCB/TNPCB).

- Uses ONLY verified real measurements from datasets/processed/tn_cpcb_air_daily_verified.csv.
- Excludes PM10 and CPCB AQI to prevent target leakage.
- Uses strict chronological (temporal) train/test split (< 2025-07-01 vs >= 2025-07-01)
  so held-out metrics reflect true forward-in-time generalization.
- Median imputer is fit strictly on the training split.
"""

from __future__ import annotations

from datetime import datetime, timezone
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from xgboost import XGBRegressor

PROJECT_ROOT = Path(__file__).resolve().parents[3]
AIR_CSV = PROJECT_ROOT / "datasets" / "processed" / "tn_cpcb_air_daily_verified.csv"
MODELS_DIR = PROJECT_ROOT / "models"
MODEL_PATH = MODELS_DIR / "tn_air_pm25_model.joblib"
META_PATH = MODELS_DIR / "air_model_metadata.json"

FEATURES = [
    "no2",
    "so2",
    "co",
    "o3",
    "nh3",
    "at_c",
    "rh_pct",
    "ws_ms",
    "bp_mmhg",
    "month",
    "dayofyear",
]
CUTOFF_DATE = "2025-07-01"


def train_and_evaluate_air_model() -> dict:
    if not AIR_CSV.exists():
        raise FileNotFoundError(f"Verified air CSV not found: {AIR_CSV}")

    df = pd.read_csv(AIR_CSV)
    df["sampled_date"] = pd.to_datetime(df["sampled_date"], errors="coerce")
    df = df.dropna(subset=["sampled_date", "pm25"]).copy()
    # Physical sanity bounds (remove sensor glitches only)
    df = df[(df["pm25"] >= 0) & (df["pm25"] <= 500)]
    df["month"] = df["sampled_date"].dt.month
    df["dayofyear"] = df["sampled_date"].dt.dayofyear

    # Require at least 3 gaseous/meteorological predictors present
    base_cols = ["no2", "so2", "co", "o3", "nh3", "at_c", "rh_pct", "ws_ms", "bp_mmhg"]
    df = df[df[base_cols].notna().sum(axis=1) >= 3].copy()

    train_df = df[df["sampled_date"] < CUTOFF_DATE]
    test_df = df[df["sampled_date"] >= CUTOFF_DATE]
    if len(train_df) < 1000 or len(test_df) < 500:
        raise ValueError(f"Insufficient split rows: train={len(train_df)}, test={len(test_df)}")

    X_train, y_train = train_df[FEATURES], train_df["pm25"]
    X_test, y_test = test_df[FEATURES], test_df["pm25"]

    candidates = {
        "RandomForestRegressor": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                (
                    "model",
                    RandomForestRegressor(
                        n_estimators=160,
                        max_depth=16,
                        min_samples_leaf=4,
                        random_state=42,
                        n_jobs=-1,
                    ),
                ),
            ]
        ),
        "XGBRegressor": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                (
                    "model",
                    XGBRegressor(
                        n_estimators=220,
                        max_depth=6,
                        learning_rate=0.06,
                        subsample=0.85,
                        colsample_bytree=0.85,
                        random_state=42,
                        n_jobs=-1,
                    ),
                ),
            ]
        ),
    }

    evals = {}
    fitted = {}
    for name, pipe in candidates.items():
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_test)
        evals[name] = {
            "mae_ug_m3": round(float(mean_absolute_error(y_test, preds)), 2),
            "rmse_ug_m3": round(float(np.sqrt(mean_squared_error(y_test, preds))), 2),
            "r2": round(float(r2_score(y_test, preds)), 4),
        }
        fitted[name] = pipe

    best_name = max(evals, key=lambda k: evals[k]["r2"])
    best_pipe = fitted[best_name]
    est = best_pipe.named_steps["model"]
    importances = sorted(
        [
            {"feature": f, "importance": round(float(imp), 4)}
            for f, imp in zip(FEATURES, est.feature_importances_)
        ],
        key=lambda x: x["importance"],
        reverse=True,
    )

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_pipe, MODEL_PATH)

    meta = {
        "modelName": best_name,
        "artifactFile": MODEL_PATH.name,
        "trainedAt": datetime.now(timezone.utc).isoformat(),
        "target": "pm25",
        "targetLabel": "Ambient PM2.5 Concentration (µg/m³)",
        "unit": "µg/m³",
        "features": FEATURES,
        "splitMethod": f"Chronological split (train < {CUTOFF_DATE}, test >= {CUTOFF_DATE})",
        "leakagePrevention": "PM10 and CPCB AQI intentionally excluded; imputer fit only on training split.",
        "datasetSource": "CPCB / TNPCB CAAQMS Daily Air Quality (Tamil Nadu, 2009–2026)",
        "datasetOrigin": "public_verified",
        "totalRowsUsed": int(len(df)),
        "trainRows": int(len(train_df)),
        "testRows": int(len(test_df)),
        "selectedMetrics": evals[best_name],
        "allModelEvaluations": evals,
        "featureImportances": importances,
    }
    META_PATH.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return meta


def get_air_model_status() -> dict:
    if not MODEL_PATH.exists() or not META_PATH.exists():
        return {"trainedModelAvailable": False, "modelName": None}
    return {"trainedModelAvailable": True, **json.loads(META_PATH.read_text(encoding="utf-8"))}


def predict_air_pm25(payload: dict) -> dict:
    if not MODEL_PATH.exists():
        raise FileNotFoundError("Air PM2.5 ML model is not trained yet.")
    pipe = joblib.load(MODEL_PATH)
    row = {f: payload.get(f) for f in FEATURES}
    X = pd.DataFrame([row])
    pred = max(0.0, float(pipe.predict(X)[0]))
    if pred <= 30:
        cat, status = "Good", "Low"
    elif pred <= 60:
        cat, status = "Satisfactory", "Low"
    elif pred <= 90:
        cat, status = "Moderate", "Moderate"
    elif pred <= 120:
        cat, status = "Poor", "High"
    elif pred <= 250:
        cat, status = "Very Poor", "Critical"
    else:
        cat, status = "Severe", "Critical"

    meta = get_air_model_status()
    return {
        "predictedPm25UgM3": round(pred, 2),
        "unit": "µg/m³",
        "cpcbCategory": cat,
        "riskStatus": status,
        "modelName": meta.get("modelName"),
        "predictionType": "Model Prediction (Not Measured Observation)",
        "disclaimer": (
            "Predicted from gaseous pollutants and meteorology using a model trained on "
            "CPCB/TNPCB Tamil Nadu station records. Verify with direct CAAQMS instrumentation."
        ),
    }


if __name__ == "__main__":
    print(json.dumps(train_and_evaluate_air_model(), indent=2))
