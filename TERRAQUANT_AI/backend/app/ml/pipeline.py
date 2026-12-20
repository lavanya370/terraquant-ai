"""Real Machine Learning Training & Inference Pipeline (Scikit-learn + XGBoost).

Trains ONLY on verified real environmental measurements stored in
`datasets/processed/tn_groundwater_verified.csv` (NWDP / Tamil Nadu SW GW).
Never trains on synthetic sample records.

Task:
- Predict groundwater Total Dissolved Solids (`tds_mg_l`, mg/L) from
  non-EC measured hydrochemical parameters (`ph`, `nitrate_mg_l`,
  `fluoride_mg_l`, `chloride_mg_l`, `sulphate_mg_l`, `total_hardness_mg_l`,
  `calcium_mg_l`, `magnesium_mg_l`, `sodium_mg_l`, `potassium_mg_l`).
- `ec_us_cm` (Electrical Conductivity) is intentionally excluded from inputs
  because TDS is frequently linearly derived from EC (~0.64 * EC), which would
  introduce trivial target leakage rather than learning multi-ion chemistry.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from xgboost import XGBRegressor

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent
DATA_PATH = PROJECT_ROOT / "datasets" / "processed" / "tn_groundwater_verified.csv"
MODELS_DIR = PROJECT_ROOT / "models"
MODEL_PATH = MODELS_DIR / "tn_groundwater_tds_model.joblib"
META_PATH = MODELS_DIR / "model_metadata.json"

FEATURE_COLS = [
    "ph",
    "nitrate_mg_l",
    "fluoride_mg_l",
    "chloride_mg_l",
    "sulphate_mg_l",
    "total_hardness_mg_l",
    "calcium_mg_l",
    "magnesium_mg_l",
    "sodium_mg_l",
    "potassium_mg_l",
]
TARGET_COL = "tds_mg_l"


def train_and_evaluate() -> dict[str, Any]:
    if not DATA_PATH.exists():
        raise FileNotFoundError(
            f"Processed verified dataset not found at {DATA_PATH}. Run ingestion first."
        )

    df = pd.read_csv(DATA_PATH)
    df = df.dropna(subset=[TARGET_COL]).copy()
    # Keep plausible positive physical range (filter extreme corrupt entry outliers > 30,000 mg/L)
    df = df[(df[TARGET_COL] > 0) & (df[TARGET_COL] <= 30000)].copy()

    if len(df) < 200:
        raise ValueError(f"Insufficient verified records ({len(df)}) for reliable training.")

    X = df[FEATURE_COLS]
    y = df[TARGET_COL]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    candidates: dict[str, Pipeline] = {
        "RandomForestRegressor": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                (
                    "model",
                    RandomForestRegressor(
                        n_estimators=220,
                        random_state=42,
                        n_jobs=-1,
                        min_samples_leaf=2,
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
                        n_estimators=240,
                        learning_rate=0.06,
                        max_depth=5,
                        subsample=0.85,
                        colsample_bytree=0.85,
                        random_state=42,
                        n_jobs=-1,
                    ),
                ),
            ]
        ),
    }

    evaluations: dict[str, dict[str, float]] = {}
    fitted: dict[str, Pipeline] = {}

    for name, pipe in candidates.items():
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_test)
        mae = float(mean_absolute_error(y_test, preds))
        rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
        r2 = float(r2_score(y_test, preds))
        evaluations[name] = {
            "mae_mg_l": round(mae, 2),
            "rmse_mg_l": round(rmse, 2),
            "r2": round(r2, 4),
        }
        fitted[name] = pipe

    best_name = max(evaluations, key=lambda k: evaluations[k]["r2"])
    best_pipe = fitted[best_name]

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_pipe, MODEL_PATH)

    # Extract feature importances cleanly
    raw_imp = best_pipe.named_steps["model"].feature_importances_
    importances = sorted(
        [
            {"feature": col, "importance": round(float(val), 4)}
            for col, val in zip(FEATURE_COLS, raw_imp)
        ],
        key=lambda x: x["importance"],
        reverse=True,
    )

    metadata: dict[str, Any] = {
        "modelName": best_name,
        "artifactFile": MODEL_PATH.name,
        "trainedAt": datetime.now(timezone.utc).isoformat(),
        "target": TARGET_COL,
        "targetLabel": "Groundwater Total Dissolved Solids (TDS, mg/L)",
        "unit": "mg/L",
        "features": FEATURE_COLS,
        "leakagePrevention": "ec_us_cm intentionally excluded; median imputer fit only on training split.",
        "datasetSource": "NWDP / Tamil Nadu SW GW Groundwater Quality (1972-2025)",
        "datasetOrigin": "public_verified",
        "totalRowsUsed": int(len(df)),
        "trainRows": int(len(X_train)),
        "testRows": int(len(X_test)),
        "selectedMetrics": evaluations[best_name],
        "allModelEvaluations": evaluations,
        "featureImportances": importances,
    }
    META_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


def get_model_status() -> dict[str, Any]:
    if not MODEL_PATH.exists() or not META_PATH.exists():
        return {
            "trainedModelAvailable": False,
            "status": "Model Not Yet Deployed",
            "plannedAlgorithms": ["Random Forest", "XGBoost"],
        }
    meta = json.loads(META_PATH.read_text(encoding="utf-8"))
    return {
        "trainedModelAvailable": True,
        "status": "Trained & Validated Model Deployed",
        **meta,
    }


def predict_groundwater_tds(payload: dict[str, float | None]) -> dict[str, Any]:
    if not MODEL_PATH.exists() or not META_PATH.exists():
        raise FileNotFoundError("Model Not Yet Deployed.")
    pipe = joblib.load(MODEL_PATH)
    meta = json.loads(META_PATH.read_text(encoding="utf-8"))

    row = pd.DataFrame([{col: payload.get(col) for col in FEATURE_COLS}])
    pred_tds = max(0.0, float(pipe.predict(row)[0]))

    if pred_tds <= 500:
        bis_status = "Low"
        bis_note = "Predicted TDS is at or below BIS IS 10500:2012 acceptable limit (500 mg/L)."
    elif pred_tds <= 2000:
        bis_status = "Moderate"
        bis_note = "Predicted TDS exceeds acceptable limit (500 mg/L) but is within permissible limit (2,000 mg/L)."
    else:
        bis_status = "Critical"
        bis_note = "Predicted TDS exceeds BIS IS 10500:2012 permissible limit (2,000 mg/L)."

    return {
        "predictedTdsMgL": round(pred_tds, 1),
        "unit": "mg/L",
        "bisStatus": bis_status,
        "bisNote": bis_note,
        "modelName": meta["modelName"],
        "testMetrics": meta["selectedMetrics"],
        "datasetSource": meta["datasetSource"],
        "predictionType": "Validated ML Regression Estimate (Not Direct Measurement)",
        "disclaimer": (
            "Predicted from hydrochemical ion inputs using the trained Tamil Nadu groundwater model. "
            "Confirm with accredited laboratory testing before regulatory or drinking-water decisions."
        ),
    }


if __name__ == "__main__":
    meta = train_and_evaluate()
    print(json.dumps(meta, indent=2))
