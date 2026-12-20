"""Idempotent database initializer & seed loader.

Seeds:
- Tamil Nadu administrative directory (38 districts + reference Taluks).
- Clearly labelled `sample_testing` observations from datasets/sample/.

Real datasets in datasets/raw/ are never altered or mixed with sample data.
"""

import json
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.standards import compute_cpcb_aqi
from app.db.database import Base, engine
from app.db.models import (
    AirMeasurement,
    Location,
    SamplingStation,
    SoilMeasurement,
    WaterMeasurement,
)

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent
LOCATIONS_FILE = BACKEND_DIR / "app" / "data" / "tamil_nadu_locations.json"
SAMPLE_FILE = PROJECT_ROOT / "datasets" / "sample" / "tn_sample_observations.json"


def init_db_and_seed(db: Session) -> dict[str, int]:
    Base.metadata.create_all(bind=engine)
    counts = {"locations": 0, "stations": 0, "water": 0, "soil": 0, "air": 0}

    if LOCATIONS_FILE.exists():
        catalog = json.loads(LOCATIONS_FILE.read_text(encoding="utf-8"))
        for state in catalog.get("states", []):
            for district in state.get("districts", []):
                for taluk in district.get("taluks", []):
                    if not db.get(Location, taluk["id"]):
                        db.add(
                            Location(
                                id=taluk["id"],
                                country=catalog.get("country", "India"),
                                state_code=state["code"],
                                state=state["name"],
                                district_code=district["code"],
                                district=district["name"],
                                taluk=taluk["name"],
                                lat=taluk["lat"],
                                lon=taluk["lon"],
                                boundary_status="centroid_reference_only",
                            )
                        )
                        counts["locations"] += 1
        db.commit()

    if SAMPLE_FILE.exists():
        sample = json.loads(SAMPLE_FILE.read_text(encoding="utf-8"))
        origin = sample.get("datasetOrigin", "sample_testing")

        for r in sample.get("water", []):
            station_id = r["id"]
            if not db.get(SamplingStation, station_id):
                db.add(
                    SamplingStation(
                        id=station_id,
                        location_id=r["talukId"],
                        medium="water",
                        station_name=r["stationName"],
                        lat=r["lat"],
                        lon=r["lon"],
                        source=r["source"],
                        data_origin=origin,
                    )
                )
                counts["stations"] += 1
            if not db.get(WaterMeasurement, r["id"]):
                p = r.get("parameters", {})
                db.add(
                    WaterMeasurement(
                        id=r["id"],
                        location_id=r["talukId"],
                        station_id=station_id,
                        sampled_date=r["sampledDate"],
                        ph=p.get("ph"),
                        tds=p.get("tds"),
                        lead=p.get("lead"),
                        arsenic=p.get("arsenic"),
                        cadmium=p.get("cadmium"),
                        mercury=p.get("mercury"),
                        chromium=p.get("chromium"),
                        source=r["source"],
                        data_origin=origin,
                    )
                )
                counts["water"] += 1

        for r in sample.get("soil", []):
            station_id = r["id"]
            if not db.get(SamplingStation, station_id):
                db.add(
                    SamplingStation(
                        id=station_id,
                        location_id=r["talukId"],
                        medium="soil",
                        station_name=r["stationName"],
                        lat=r["lat"],
                        lon=r["lon"],
                        source=r["source"],
                        data_origin=origin,
                    )
                )
                counts["stations"] += 1
            if not db.get(SoilMeasurement, r["id"]):
                p = r.get("parameters", {})
                db.add(
                    SoilMeasurement(
                        id=r["id"],
                        location_id=r["talukId"],
                        station_id=station_id,
                        sampled_date=r["sampledDate"],
                        ph=p.get("ph"),
                        lead=p.get("lead"),
                        arsenic=p.get("arsenic"),
                        cadmium=p.get("cadmium"),
                        mercury=p.get("mercury"),
                        chromium=p.get("chromium"),
                        source=r["source"],
                        data_origin=origin,
                    )
                )
                counts["soil"] += 1

        for r in sample.get("air", []):
            station_id = r["id"]
            if not db.get(SamplingStation, station_id):
                db.add(
                    SamplingStation(
                        id=station_id,
                        location_id=r["talukId"],
                        medium="air",
                        station_name=r["stationName"],
                        lat=r["lat"],
                        lon=r["lon"],
                        source=r["source"],
                        data_origin=origin,
                    )
                )
                counts["stations"] += 1
            if not db.get(AirMeasurement, r["id"]):
                p = r.get("parameters", {})
                aqi_res = compute_cpcb_aqi(p)
                db.add(
                    AirMeasurement(
                        id=r["id"],
                        location_id=r["talukId"],
                        station_id=station_id,
                        sampled_date=r["sampledDate"],
                        pm25=p.get("pm25"),
                        pm10=p.get("pm10"),
                        no2=p.get("no2"),
                        so2=p.get("so2"),
                        co=p.get("co"),
                        o3=p.get("o3"),
                        aqi=aqi_res["aqi"],
                        cpcb_category=aqi_res["cpcbCategory"],
                        source=r["source"],
                        data_origin=origin,
                    )
                )
                counts["air"] += 1

        db.commit()

    return counts
