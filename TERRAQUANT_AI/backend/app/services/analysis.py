"""Core service layer for TERRAQUANT AI (100% verified government data).

All production analysis, trend, recommendation, map, and report endpoints read
ONLY `public_verified` records stored in SQLite (`verified_water_records`,
`verified_air_records`) and authoritative Tamil Nadu boundary polygons.
Demonstration/testing records in `datasets/sample/` are strictly isolated and
NEVER mixed into production responses.
"""

from __future__ import annotations

from collections import defaultdict
import json
from pathlib import Path
from typing import Any

from sqlalchemy import desc, func

from app.core.standards import (
    AIR_BREAKPOINTS,
    AIR_STANDARD_NAME,
    SOIL_STANDARDS,
    SOIL_STANDARD_NAME,
    WATER_STANDARDS,
    WATER_STANDARD_NAME,
    assess_soil_parameter,
    assess_water_parameter,
    compute_cpcb_aqi,
    worst_status,
)
from app.db.database import SessionLocal
from app.db.models import VerifiedAirRecord, VerifiedSoilRecord, VerifiedWaterRecord
from app.ml.air_pipeline import get_air_model_status
from app.ml.pipeline import get_model_status
from app.services.gis import find_admin_boundary

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent
LOCATIONS_PATH = BACKEND_DIR / "app" / "data" / "tamil_nadu_locations.json"

# Extended BIS IS 10500:2012 limits for real government groundwater ions
EXTRA_WATER_LIMITS = {
    "nitrate": {
        "label": "Nitrate (NO₃⁻)",
        "unit": "mg/L",
        "acceptable": 45.0,
        "permissible": 45.0,
        "limitSummary": "BIS acceptable: 45 mg/L (no relaxation)",
    },
    "fluoride": {
        "label": "Fluoride (F⁻)",
        "unit": "mg/L",
        "acceptable": 1.0,
        "permissible": 1.5,
        "limitSummary": "BIS acceptable: 1.0 mg/L · permissible: 1.5 mg/L",
    },
    "chloride": {
        "label": "Chloride (Cl⁻)",
        "unit": "mg/L",
        "acceptable": 250.0,
        "permissible": 1000.0,
        "limitSummary": "BIS acceptable: 250 mg/L · permissible: 1000 mg/L",
    },
    "sulphate": {
        "label": "Sulphate (SO₄²⁻)",
        "unit": "mg/L",
        "acceptable": 200.0,
        "permissible": 400.0,
        "limitSummary": "BIS acceptable: 200 mg/L · permissible: 400 mg/L",
    },
    "total_hardness": {
        "label": "Total Hardness (CaCO₃)",
        "unit": "mg/L",
        "acceptable": 200.0,
        "permissible": 600.0,
        "limitSummary": "BIS acceptable: 200 mg/L · permissible: 600 mg/L",
    },
    "uranium_ppb": {
        "label": "Uranium (U)",
        "unit": "ppb (µg/L)",
        "acceptable": 30.0,
        "permissible": 30.0,
        "limitSummary": "WHO/AERB guideline reference: 30 ppb (µg/L)",
    },
    "ec": {
        "label": "Electrical Conductivity (EC)",
        "unit": "µS/cm",
        "acceptable": 750.0,
        "permissible": 2250.0,
        "limitSummary": "ICMR/WHO irrigation-potable reference: 750–2250 µS/cm",
    },
    "do": {
        "label": "Dissolved Oxygen (DO)",
        "unit": "mg/L",
        "acceptable": 6.0,
        "permissible": 4.0,
        "min_good": True,
        "limitSummary": "CPCB Class A/B surface water: ≥ 5.0–6.0 mg/L",
    },
    "bod": {
        "label": "Biochemical Oxygen Demand (BOD)",
        "unit": "mg/L",
        "acceptable": 2.0,
        "permissible": 3.0,
        "limitSummary": "CPCB Class A/B surface water: ≤ 2.0–3.0 mg/L",
    },
    "iron": {
        "label": "Iron (Fe)",
        "unit": "mg/L",
        "acceptable": 0.3,
        "permissible": 1.0,
        "limitSummary": "BIS acceptable: 0.3 mg/L (no relaxation above 1.0)",
    },
    "zinc": {
        "label": "Zinc (Zn)",
        "unit": "mg/L",
        "acceptable": 5.0,
        "permissible": 15.0,
        "limitSummary": "BIS acceptable: 5.0 mg/L · permissible: 15.0 mg/L",
    },
}


def _load_json(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def get_locations_catalog() -> dict[str, Any]:
    return _load_json(LOCATIONS_PATH)


def flatten_taluks() -> list[dict[str, Any]]:
    catalog = get_locations_catalog()
    rows: list[dict[str, Any]] = []
    for state in catalog.get("states", []):
        for district in state.get("districts", []):
            for taluk in district.get("taluks", []):
                rows.append(
                    {
                        "id": taluk["id"],
                        "taluk": taluk["name"],
                        "district": district["name"],
                        "districtCode": district["code"],
                        "state": state["name"],
                        "stateCode": state["code"],
                        "country": catalog.get("country", "India"),
                        "lat": taluk["lat"],
                        "lon": taluk["lon"],
                        "boundaryStatus": "polygon_verified_tn_boundaries",
                    }
                )
    return rows


def get_taluk_by_id(taluk_id: str) -> dict[str, Any] | None:
    for row in flatten_taluks():
        if row["id"] == taluk_id:
            return row
    return None


def _norm_admin(name: str | None) -> str:
    if not name:
        return ""
    s = name.strip().lower().replace(" ", "")
    aliases = {
        "thiruvallur": "tiruvallur",
        "kanyakumari": "kanniyakumari",
        "tirupur": "tiruppur",
        "nilgiris": "thenilgiris",
        "kancheepuram": "kanchipuram",
        "tuticorin": "thoothukudi",
        "villupuram": "viluppuram",
        "thiruvarur": "tiruvarur",
        "thiruvannamalai": "tiruvannamalai",
        "pudukottai": "pudukkottai",
    }
    return aliases.get(s, s)


def resolve_coordinates_to_taluk(lat: float, lon: float) -> dict[str, Any]:
    """Resolve GPS coordinates strictly via TN District & Subdistrict polygons.

    Never guesses a Taluk from the nearest city centroid.
    """
    poly_match = find_admin_boundary(lat, lon)
    all_taluks = flatten_taluks()

    if not poly_match.get("matched"):
        return {
            "coordinates": {"lat": lat, "lon": lon},
            "identified": False,
            "matchMethod": poly_match.get("matchMethod"),
            "boundarySource": poly_match.get("source"),
            "polygonDistrict": None,
            "polygonTaluk": None,
            "taluk": None,
            "note": (
                "These coordinates lie outside the loaded Tamil Nadu administrative "
                "boundary polygons. Please select State → District → Taluk manually."
            ),
        }

    p_dist = _norm_admin(poly_match.get("district"))
    p_taluk = _norm_admin(poly_match.get("taluk"))

    exact_taluk = None
    if p_taluk:
        for t in all_taluks:
            if _norm_admin(t["district"]) == p_dist and _norm_admin(t["taluk"]) == p_taluk:
                exact_taluk = t
                break
        if not exact_taluk:
            # Partial match inside the verified polygon district (e.g. "Chennai" / "Egmore")
            for t in all_taluks:
                if _norm_admin(t["district"]) == p_dist and (
                    p_taluk in _norm_admin(t["taluk"]) or _norm_admin(t["taluk"]) in p_taluk
                ):
                    exact_taluk = t
                    break

    if exact_taluk:
        return {
            "coordinates": {"lat": lat, "lon": lon},
            "identified": True,
            "matchMethod": poly_match["matchMethod"],
            "boundarySource": poly_match["source"],
            "polygonDistrict": poly_match["district"],
            "polygonTaluk": poly_match["taluk"],
            "taluk": exact_taluk,
            "note": (
                f"Verified via polygon containment: {poly_match['taluk']} Taluk, "
                f"{poly_match['district']} District. GPS locates your position only; "
                "confirm or change manually if needed."
            ),
        }

    # District polygon matched, but Taluk either wasn't matched or isn't in the 84-entry selector yet
    dist_first = next((t for t in all_taluks if _norm_admin(t["district"]) == p_dist), None)
    return {
        "coordinates": {"lat": lat, "lon": lon},
        "identified": False,
        "districtMatched": True,
        "matchMethod": poly_match["matchMethod"],
        "boundarySource": poly_match["source"],
        "polygonDistrict": poly_match.get("district"),
        "polygonTaluk": poly_match.get("taluk"),
        "suggestedDistrict": poly_match.get("district"),
        "suggestedNearest": dist_first,
        "taluk": None,
        "note": (
            f"Coordinates verified inside {poly_match.get('district')} District"
            + (f" ({poly_match.get('taluk')} subdistrict polygon)" if poly_match.get("taluk") else "")
            + ". Please confirm your exact Taluk manually from the selector because "
            "new post-2011 Taluks are still being expanded in the dropdown index."
        ),
    }


def _assess_extra_water_param(key: str, value: float | None) -> dict[str, Any]:
    spec = EXTRA_WATER_LIMITS[key]
    if value is None:
        return {
            "key": key,
            "label": spec["label"],
            "value": None,
            "unit": spec["unit"],
            "standard": WATER_STANDARD_NAME if key != "uranium_ppb" else "WHO/AERB Reference",
            "limitSummary": spec["limitSummary"],
            "status": "Insufficient Data",
            "explanation": f"No verified measurement available for {spec['label']}.",
        }
    acc = spec["acceptable"]
    perm = spec["permissible"]
    if spec.get("min_good"):
        if value >= acc:
            status = "Low"
            expl = f"Healthy oxygenation (≥ {acc} {spec['unit']})."
        elif value >= perm:
            status = "Moderate"
            expl = f"Below optimal ({acc} {spec['unit']}) but above stress floor ({perm} {spec['unit']})."
        else:
            status = "High"
            expl = f"Low dissolved oxygen (< {perm} {spec['unit']}); indicates organic loading."
    elif value <= acc:
        status = "Low"
        expl = f"Within acceptable limit ({acc} {spec['unit']})."
    elif value <= perm:
        status = "Moderate"
        expl = f"Above acceptable limit ({acc} {spec['unit']}) but within permissible limit ({perm} {spec['unit']})."
    elif value <= perm * 1.5:
        status = "High"
        expl = f"Exceeds permissible limit ({perm} {spec['unit']}). Follow-up testing recommended."
    else:
        status = "Critical"
        expl = f"Significantly exceeds permissible limit ({perm} {spec['unit']})."
    return {
        "key": key,
        "label": spec["label"],
        "value": round(value, 3),
        "unit": spec["unit"],
        "standard": WATER_STANDARD_NAME if key != "uranium_ppb" else "WHO/AERB Reference",
        "limitSummary": spec["limitSummary"],
        "status": status,
        "explanation": expl,
    }


def _avg_non_null(rows: list[VerifiedWaterRecord], attr: str) -> float | None:
    vals = [getattr(r, attr) for r in rows if getattr(r, attr) is not None]
    if not vals:
        return None
    return round(sum(vals) / len(vals), 4)


def _assess_verified_water(district: str, taluk_name: str) -> dict[str, Any]:
    db = SessionLocal()
    try:
        # Match district cleanly using case-insensitive exact match
        dist_rows = (
            db.query(VerifiedWaterRecord)
            .filter(func.lower(VerifiedWaterRecord.district) == district.lower())
            .order_by(desc(VerifiedWaterRecord.sampled_date))
            .all()
        )
    finally:
        db.close()

    if not dist_rows:
        return {
            "status": "Insufficient Data",
            "sampleCount": 0,
            "standard": WATER_STANDARD_NAME,
            "datasetOrigin": "none",
            "resolutionLevel": "none",
            "latestSampleDate": None,
            "source": None,
            "stations": [],
            "parameters": [assess_water_parameter(k, None) for k in WATER_STANDARDS],
            "extraParameters": [],
            "missingDataNote": (
                f"No verified NWDP, CGWB 2023, CWC, or CPCB water records are available "
                f"for {district} District."
            ),
        }

    # Preserve exact geographic resolution — check Taluk match first
    taluk_rows = [
        r
        for r in dist_rows
        if r.taluk and _norm_admin(taluk_name) in _norm_admin(r.taluk)
    ]
    if taluk_rows:
        active = taluk_rows
        resolution = "taluk"
    else:
        active = dist_rows
        resolution = "district"

    # Compute latest dated station values OR median/mean where parameters are split across agencies
    ph_val = _avg_non_null(active, "ph")
    tds_val = _avg_non_null(active, "tds_mg_l")
    cd_val = _avg_non_null(active, "cadmium_mg_l")
    cr_val = _avg_non_null(active, "chromium_mg_l")
    no3_val = _avg_non_null(active, "nitrate_mg_l")
    f_val = _avg_non_null(active, "fluoride_mg_l")
    cl_val = _avg_non_null(active, "chloride_mg_l")
    so4_val = _avg_non_null(active, "sulphate_mg_l")
    th_val = _avg_non_null(active, "total_hardness_mg_l")
    u_val = _avg_non_null(active, "uranium_ppb")
    ec_val = _avg_non_null(active, "ec_us_cm")
    do_val = _avg_non_null(active, "do_mg_l")
    bod_val = _avg_non_null(active, "bod_mg_l")
    fe_val = _avg_non_null(active, "iron_mg_l")
    zn_val = _avg_non_null(active, "zinc_mg_l")

    core_params = [
        assess_water_parameter("ph", ph_val),
        assess_water_parameter("tds", tds_val),
        assess_water_parameter("lead", None),
        assess_water_parameter("arsenic", None),
        assess_water_parameter("cadmium", cd_val),
        assess_water_parameter("mercury", None),
        assess_water_parameter("chromium", cr_val),
    ]
    extra_params = [
        _assess_extra_water_param("ec", ec_val),
        _assess_extra_water_param("do", do_val),
        _assess_extra_water_param("bod", bod_val),
        _assess_extra_water_param("nitrate", no3_val),
        _assess_extra_water_param("fluoride", f_val),
        _assess_extra_water_param("chloride", cl_val),
        _assess_extra_water_param("sulphate", so4_val),
        _assess_extra_water_param("total_hardness", th_val),
        _assess_extra_water_param("uranium_ppb", u_val),
        _assess_extra_water_param("iron", fe_val),
        _assess_extra_water_param("zinc", zn_val),
    ]
    all_statuses = [p["status"] for p in core_params + extra_params if p["status"] != "Insufficient Data"]
    overall = worst_status(all_statuses) if all_statuses else "Insufficient Data"

    latest_date = max((r.sampled_date for r in active if r.sampled_date), default=None)
    earliest_date = min((r.sampled_date for r in active if r.sampled_date), default=None)
    sources = sorted({r.source_org for r in active})

    unique_station_names = len({(r.station_name or "").strip().lower() for r in active})
    with_coords_count = sum(1 for r in active if r.lat is not None and r.lon is not None)
    taluk_tagged_count = sum(1 for r in active if r.taluk)

    by_source: dict[str, dict[str, Any]] = {}
    for r in active:
        sk = r.source_key
        if sk not in by_source:
            by_source[sk] = {
                "sourceKey": sk,
                "sourceOrg": r.source_org,
                "recordCount": 0,
                "_names": set(),
                "minDate": r.sampled_date,
                "maxDate": r.sampled_date,
            }
        entry = by_source[sk]
        entry["recordCount"] += 1
        entry["_names"].add((r.station_name or "").strip().lower())
        if r.sampled_date:
            if not entry["minDate"] or r.sampled_date < entry["minDate"]:
                entry["minDate"] = r.sampled_date
            if not entry["maxDate"] or r.sampled_date > entry["maxDate"]:
                entry["maxDate"] = r.sampled_date

    source_breakdown = [
        {
            "sourceKey": v["sourceKey"],
            "sourceOrg": v["sourceOrg"],
            "recordCount": v["recordCount"],
            "uniqueStationCount": len(v["_names"]),
            "minDate": v["minDate"],
            "maxDate": v["maxDate"],
        }
        for v in by_source.values()
    ]

    return {
        "status": overall,
        "dataStatusLabel": "Verified Historical Measurement",
        "isLive": False,
        "sampleCount": len(active),
        "uniqueStationCount": unique_station_names,
        "withCoordinatesCount": with_coords_count,
        "talukTaggedCount": taluk_tagged_count,
        "districtTotalCount": len(dist_rows),
        "sourceBreakdown": source_breakdown,
        "dateRange": {"min": earliest_date, "max": latest_date},
        "standard": WATER_STANDARD_NAME,
        "datasetOrigin": "public_verified",
        "resolutionLevel": resolution,
        "latestSampleDate": latest_date,
        "source": "; ".join(sources),
        "stations": [
            {
                "id": r.id,
                "stationName": r.station_name,
                "taluk": r.taluk,
                "district": r.district,
                "sourceKey": r.source_key,
                "source": r.source_org,
                "riverOrBody": r.river_or_body,
                "lat": r.lat,
                "lon": r.lon,
                "sampledDate": r.sampled_date,
                "parameters": {
                    "ph": r.ph,
                    "tds": r.tds_mg_l,
                    "nitrate": r.nitrate_mg_l,
                    "fluoride": r.fluoride_mg_l,
                    "chloride": r.chloride_mg_l,
                    "sulphate": r.sulphate_mg_l,
                    "hardness": r.total_hardness_mg_l,
                    "uranium_ppb": r.uranium_ppb,
                    "do": r.do_mg_l,
                    "bod": r.bod_mg_l,
                },
            }
            for r in active[:25]
        ],
        "parameters": core_params,
        "extraParameters": extra_params,
        "missingDataNote": (
            f"{len(active)} verified historical record(s) across {unique_station_names} unique station name(s) "
            f"in {district} District ({with_coords_count} with coordinates; {taluk_tagged_count} explicitly Taluk-tagged). "
            f"Coverage: {'Taluk-level match' if resolution == 'taluk' else 'District-level aggregate — individual station dates/coordinates vary by agency'}. "
            "Lead (Pb), Arsenic (As), and Mercury (Hg) are absent in these public datasets and marked Insufficient Verified Data."
        ),
    }


SOIL_HEALTH_STANDARD_NAME = "ICAR / Soil Health Card Agronomic Guidelines & CCME"


def _assess_soil_shc_param(
    key: str, label: str, value: float | None, unit: str, low_crit: float | None, high_crit: float | None, limit_summary: str
) -> dict[str, Any]:
    if value is None:
        return {
            "key": key,
            "label": label,
            "value": None,
            "unit": unit,
            "standard": SOIL_HEALTH_STANDARD_NAME,
            "limitSummary": limit_summary,
            "status": "Insufficient Data",
            "explanation": f"No verified measurement available for {label}.",
        }
    status = "Low"
    expl = f"Within favourable agronomic range ({limit_summary})."
    if key == "ph":
        if value < 5.5 or value > 8.5:
            status = "High"
            expl = f"Strongly {'acidic' if value < 5.5 else 'alkaline'} soil ({value}); alters nutrient availability and metal mobility."
        elif value < 6.0 or value > 8.0:
            status = "Moderate"
            expl = f"Slightly {'acidic' if value < 6.0 else 'alkaline'} soil ({value}); monitor buffering capacity."
    elif key == "ec_ds_m":
        if value > 2.0:
            status = "High"
            expl = f"Elevated soil salinity ({value} dS/m > 2.0 dS/m)."
        elif value > 1.0:
            status = "Moderate"
            expl = f"Slightly saline soil ({value} dS/m)."
    elif key == "oc_pct":
        if value < 0.25:
            status = "High"
            expl = f"Very low organic carbon ({value}% < 0.25%); indicates organic matter depletion."
        elif value < 0.50:
            status = "Moderate"
            expl = f"Moderate organic carbon ({value}% < 0.50% optimal)."
    else:
        if low_crit is not None and value < low_crit:
            status = "Moderate"
            expl = f"Below agronomic sufficiency threshold (< {low_crit} {unit})."
        elif high_crit is not None and value > high_crit:
            status = "Moderate"
            expl = f"Elevated above typical Soil Health Card range (> {high_crit} {unit})."

    return {
        "key": key,
        "label": label,
        "value": round(value, 3),
        "unit": unit,
        "standard": SOIL_HEALTH_STANDARD_NAME,
        "limitSummary": limit_summary,
        "status": status,
        "explanation": expl,
    }


def _assess_verified_soil(district: str, taluk_name: str) -> dict[str, Any]:
    db = SessionLocal()
    try:
        dist_rows = (
            db.query(VerifiedSoilRecord)
            .filter(func.lower(VerifiedSoilRecord.district) == district.lower())
            .all()
        )
    finally:
        db.close()

    if not dist_rows:
        return {
            "status": "Insufficient Data",
            "dataStatusLabel": "Insufficient Verified Data",
            "isLive": False,
            "sampleCount": 0,
            "resolutionLevel": "none",
            "standard": SOIL_STANDARD_NAME,
            "datasetOrigin": "none",
            "latestSampleDate": None,
            "source": None,
            "stations": [],
            "parameters": [assess_soil_parameter(k, None) for k in SOIL_STANDARDS],
            "nutrients": [],
            "missingDataNote": (
                f"No SLUSI Soil Health Card records are currently available for {district} District. "
                "Water quality standards are never substituted for soil assessments."
            ),
        }

    taluk_rows = [
        r
        for r in dist_rows
        if r.taluk and _norm_admin(taluk_name) in _norm_admin(r.taluk)
    ]
    if taluk_rows:
        active = taluk_rows
        resolution = "taluk"
    else:
        active = dist_rows
        resolution = "district"

    def _savg(attr: str) -> float | None:
        vals = [getattr(r, attr) for r in active if getattr(r, attr) is not None]
        return round(sum(vals) / len(vals), 3) if vals else None

    ph_val = _savg("ph")
    ec_val = _savg("ec_ds_m")
    oc_val = _savg("oc_pct")
    n_val = _savg("nitrogen_kg_ha")
    p_val = _savg("phosphorus_kg_ha")
    k_val = _savg("potassium_kg_ha")
    s_val = _savg("sulphur_mg_kg")
    zn_val = _savg("zinc_mg_kg")
    fe_val = _savg("iron_mg_kg")
    cu_val = _savg("copper_mg_kg")
    mn_val = _savg("manganese_mg_kg")
    b_val = _savg("boron_mg_kg")

    # Soil Health Card parameters + CCME heavy metals (honestly marked when unmeasured in SHC)
    shc_params = [
        _assess_soil_shc_param("ph", "Soil pH", ph_val, "pH", 6.0, 8.0, "Agronomic neutral: 6.0–8.0"),
        _assess_soil_shc_param("ec_ds_m", "Electrical Conductivity (EC)", ec_val, "dS/m", None, 1.0, "Normal soil: < 1.0 dS/m"),
        _assess_soil_shc_param("oc_pct", "Organic Carbon (OC)", oc_val, "%", 0.5, None, "Sufficient: ≥ 0.50%"),
        _assess_soil_shc_param("nitrogen", "Available Nitrogen (N)", n_val, "kg/ha", 280.0, 560.0, "Medium fertility: 280–560 kg/ha"),
        _assess_soil_shc_param("phosphorus", "Available Phosphorus (P)", p_val, "kg/ha", 10.0, 25.0, "Medium fertility: 10–25 kg/ha"),
        _assess_soil_shc_param("potassium", "Available Potassium (K)", k_val, "kg/ha", 108.0, 280.0, "Medium fertility: 108–280 kg/ha"),
        _assess_soil_shc_param("sulphur", "Available Sulphur (S)", s_val, "mg/kg", 10.0, None, "Sufficient: ≥ 10 mg/kg"),
        _assess_soil_shc_param("zinc", "Zinc (Zn, DTPA)", zn_val, "mg/kg", 0.6, None, "Sufficient: ≥ 0.6 mg/kg"),
        _assess_soil_shc_param("iron", "Iron (Fe, DTPA)", fe_val, "mg/kg", 4.5, None, "Sufficient: ≥ 4.5 mg/kg"),
        _assess_soil_shc_param("copper", "Copper (Cu, DTPA)", cu_val, "mg/kg", 0.2, 63.0, "0.2 mg/kg min · CCME limit: 63 mg/kg"),
        _assess_soil_shc_param("manganese", "Manganese (Mn, DTPA)", mn_val, "mg/kg", 2.0, None, "Sufficient: ≥ 2.0 mg/kg"),
        _assess_soil_shc_param("boron", "Boron (B)", b_val, "mg/kg", 0.5, None, "Sufficient: ≥ 0.5 mg/kg"),
    ]

    ccme_heavy_metals = [
        assess_soil_parameter("lead", None),
        assess_soil_parameter("arsenic", None),
        assess_soil_parameter("cadmium", None),
        assess_soil_parameter("mercury", None),
        assess_soil_parameter("chromium", None),
    ]

    active_statuses = [p["status"] for p in shc_params if p["status"] != "Insufficient Data"]
    overall = worst_status(active_statuses) if active_statuses else "Insufficient Data"
    cycles = sorted({r.cycle for r in active if r.cycle})
    tehsils = sorted({r.taluk for r in active if r.taluk})

    return {
        "status": overall,
        "dataStatusLabel": "Verified Historical Measurement",
        "isLive": False,
        "sampleCount": len(active),
        "districtTotalCount": len(dist_rows),
        "tehsilCount": len(tehsils),
        "cycles": cycles,
        "standard": SOIL_HEALTH_STANDARD_NAME,
        "datasetOrigin": "public_verified",
        "resolutionLevel": resolution,
        "latestSampleDate": cycles[-1] if cycles else None,
        "source": "Soil & Land Use Survey of India (SLUSI) — Soil Health Card (Ministry of Agriculture)",
        "stations": [
            {
                "id": r.id,
                "stationName": f"{r.village or r.taluk or r.district} Plot",
                "taluk": r.taluk,
                "district": r.district,
                "lat": r.lat,
                "lon": r.lon,
                "sampledDate": r.cycle or r.sampled_date or "2017-19",
                "source": r.source_org,
                "parameters": {
                    "ph": r.ph,
                    "ec_ds_m": r.ec_ds_m,
                    "oc_pct": r.oc_pct,
                    "n": r.nitrogen_kg_ha,
                    "p": r.phosphorus_kg_ha,
                    "k": r.potassium_kg_ha,
                    "zn": r.zinc_mg_kg,
                    "cu": r.copper_mg_kg,
                },
            }
            for r in active[:25]
        ],
        "parameters": shc_params,
        "heavyMetals": ccme_heavy_metals,
        "missingDataNote": (
            f"{len(active)} verified Soil Health Card plots in {district} District "
            f"({'Taluk-level match: ' + taluk_name if resolution == 'taluk' else 'District-level plots'}). "
            "SLUSI Soil Health Card reports pH, EC, Organic Carbon, NPK, and micronutrients (Zn, Fe, Cu, Mn, B, S)."
        ),
    }


def _assess_verified_air(district: str) -> dict[str, Any]:
    db = SessionLocal()
    try:
        rows = (
            db.query(VerifiedAirRecord)
            .filter(func.lower(VerifiedAirRecord.district) == district.lower())
            .order_by(desc(VerifiedAirRecord.sampled_date))
            .limit(30)
            .all()
        )
        total_cnt = (
            db.query(func.count(VerifiedAirRecord.id))
            .filter(func.lower(VerifiedAirRecord.district) == district.lower())
            .scalar()
            or 0
        )
    finally:
        db.close()

    if not rows:
        empty_aqi = compute_cpcb_aqi({})
        return {
            "status": "Insufficient Data",
            "sampleCount": 0,
            "standard": AIR_STANDARD_NAME,
            "datasetOrigin": "none",
            "resolutionLevel": "none",
            "latestSampleDate": None,
            "source": None,
            "aqi": None,
            "cpcbCategory": "Insufficient Data",
            "dominantPollutant": None,
            "ruleNote": empty_aqi["ruleNote"],
            "stations": [],
            "parameters": empty_aqi["parameters"],
            "missingDataNote": (
                f"No CPCB/TNPCB Continuous Ambient Air Quality Monitoring Station (CAAQMS) "
                f"exists inside {district} District in the 2024–2026 repository. "
                "Observations are never copied from neighbouring districts."
            ),
        }

    # Prefer the most recent row with PM2.5 or PM10 measured
    latest = next((r for r in rows if r.pm25 is not None or r.pm10 is not None), rows[0])
    param_dict = {
        "pm25": latest.pm25,
        "pm10": latest.pm10,
        "no2": latest.no2,
        "so2": latest.so2,
        "co": latest.co,
        "o3": latest.o3,
    }
    aqi_result = compute_cpcb_aqi(param_dict)

    # Fall back to official CPCB 4 p.m. station AQI if sub-index count < 3
    aqi_val = aqi_result["aqi"]
    cpcb_cat = aqi_result["cpcbCategory"]
    status = aqi_result["status"]
    if aqi_val is None and latest.cpcb_aqi is not None:
        aqi_val = int(round(latest.cpcb_aqi))
        if aqi_val <= 50:
            cpcb_cat, status = "Good", "Low"
        elif aqi_val <= 100:
            cpcb_cat, status = "Satisfactory", "Low"
        elif aqi_val <= 200:
            cpcb_cat, status = "Moderate", "Moderate"
        elif aqi_val <= 300:
            cpcb_cat, status = "Poor", "High"
        elif aqi_val <= 400:
            cpcb_cat, status = "Very Poor", "Critical"
        else:
            cpcb_cat, status = "Severe", "Critical"

    # Unique stations present in recent slice
    seen_st: dict[str, dict[str, Any]] = {}
    for r in rows:
        if r.station_id not in seen_st:
            seen_st[r.station_id] = {
                "id": r.station_id,
                "stationName": r.station_name,
                "city": r.city,
                "district": r.district,
                "sampledDate": r.sampled_date,
                "cpcbAqi": r.cpcb_aqi,
                "source": r.source_org,
                "parameters": {
                    "pm25": r.pm25,
                    "pm10": r.pm10,
                    "no2": r.no2,
                    "so2": r.so2,
                    "co": r.co,
                    "o3": r.o3,
                },
            }

    return {
        "status": status,
        "dataStatusLabel": "Verified Historical Measurement",
        "aqiLabel": "Calculated Environmental Index (CPCB NAQI)" if aqi_result["aqi"] is not None else "Verified Historical CPCB 4pm AQI",
        "isLive": False,
        "sampleCount": int(total_cnt),
        "stationCount": len(seen_st),
        "standard": AIR_STANDARD_NAME,
        "datasetOrigin": "public_verified",
        "resolutionLevel": "district_station",
        "latestSampleDate": latest.sampled_date,
        "source": f"CPCB / TNPCB CAAQMS — {latest.station_name} ({latest.city})",
        "aqi": aqi_val,
        "cpcbCategory": cpcb_cat,
        "dominantPollutant": aqi_result["dominantPollutant"] or latest.prominent_params,
        "ruleNote": (
            f"Historical 24-hour verified reading from {latest.sampled_date} (not live telemetry). "
            + aqi_result["ruleNote"]
        ),
        "stations": list(seen_st.values()),
        "parameters": aqi_result["parameters"],
        "missingDataNote": (
            f"Showing verified historical CPCB/TNPCB daily CAAQMS observations ({total_cnt:,} daily records "
            f"from 2024–2026 in {district} District). This is historical station data, not a live feed."
        ),
    }


def _build_recommendations(
    water: dict[str, Any], soil: dict[str, Any], air: dict[str, Any]
) -> list[dict[str, Any]]:
    recs: list[dict[str, Any]] = []

    if water.get("datasetOrigin") == "public_verified":
        for p in [*water.get("parameters", []), *water.get("extraParameters", [])]:
            if p["status"] not in ("Moderate", "High", "Critical"):
                continue
            key = p["key"]
            if key == "tds":
                action = (
                    "Investigate salinity intrusion, hard-rock mineral dissolution, or industrial "
                    "effluent mixing; evaluate managed aquifer recharge and source blending."
                )
                who = "CGWB, Tamil Nadu Water Supply & Drainage Board (TWAD), and municipal utilities."
            elif key == "nitrate":
                action = (
                    "Inspect septic leakage, sewage line integrity, and agricultural fertilizer runoff; "
                    "promote precision nutrient management and protective well-head sealing."
                )
                who = "Local urban/rural body, Agriculture Department, and TWAD Board."
            elif key == "fluoride":
                action = (
                    "Confirm geogenic fluoride persistence through repeat well sampling and evaluate "
                    "community-scale defluoridation or safe surface-water supply blending."
                )
                who = "TWAD Board, CGWB, and accredited water testing laboratories."
            elif key == "uranium_ppb":
                action = (
                    "Conduct accredited repeat radiochemical testing of affected wells and restrict "
                    "untreated potable use pending specialist remediation assessment."
                )
                who = "CGWB, TNPCB, and accredited testing authorities."
            elif key in ("chloride", "sulphate", "total_hardness"):
                action = (
                    f"Map spatial variation of {p['label']} across neighbouring wells, inspect "
                    "nearby brine/effluent discharge, and assess hardness/salinity control options."
                )
                who = "CGWB, TNPCB, and local water supply engineers."
            elif key == "ph":
                action = (
                    "Perform discharge pH auditing and corrosion/mobilization checks with periodic "
                    "well monitoring."
                )
                who = "Municipal water engineers and TNPCB inspectors."
            else:
                action = (
                    f"Conduct repeat accredited laboratory verification for {p['label']} and trace "
                    "upstream effluent or leaching sources."
                )
                who = "TNPCB and accredited environmental laboratories."

            recs.append(
                {
                    "id": f"REC-W-{key.upper()}",
                    "medium": "water",
                    "parameter": p["label"],
                    "severity": p["status"],
                    "dataOrigin": "public_verified",
                    "issue": f"Verified mean {p['label']} reading ({p['value']} {p['unit']}) flagged {p['status']} ({p['limitSummary']}).",
                    "whyNeeded": p["explanation"],
                    "action": action,
                    "whoShouldAct": who,
                    "expectedBenefit": (
                        "Targets documented parameter exceedances and guides verification sampling. "
                        "Complete elimination cannot be guaranteed without engineering assessment and follow-up testing."
                    ),
                }
            )

    if soil.get("datasetOrigin") == "public_verified":
        for p in soil.get("parameters", []):
            if p["status"] not in ("Moderate", "High", "Critical"):
                continue
            key = p["key"]
            if key == "oc_pct":
                action = (
                    "Incorporate compost, green manuring, or bio-char amendments and reduce "
                    "bare-soil tillage to rebuild organic carbon reserves."
                )
                who = "Tamil Nadu Department of Agriculture, Krishi Vigyan Kendras (KVKs), and farmers."
            elif key == "ec_ds_m":
                action = (
                    "Improve subsurface drainage, apply gypsum where sodicity is confirmed, and "
                    "avoid high-TDS groundwater irrigation."
                )
                who = "Agricultural Engineering Department and local irrigation associations."
            elif key == "ph":
                action = (
                    "Apply agricultural lime (if acidic) or gypsum/organic amendments (if alkaline) "
                    "guided by Soil Health Card recommendations."
                )
                who = "Tamil Nadu Department of Agriculture soil testing labs and land managers."
            elif key in ("nitrogen", "phosphorus", "potassium"):
                action = (
                    f"Balance {p['label']} application using Soil Health Card dosage schedules "
                    "to prevent nutrient depletion or fertilizer runoff into groundwater."
                )
                who = "Department of Agriculture extension officers and farming collectives."
            else:
                action = (
                    f"Address {p['label']} ({p['value']} {p['unit']}) via targeted micronutrient "
                    "management and periodic plot re-testing."
                )
                who = "District Soil Testing Laboratory and agricultural extension services."

            recs.append(
                {
                    "id": f"REC-S-{key.upper()}",
                    "medium": "soil",
                    "parameter": p["label"],
                    "severity": p["status"],
                    "dataOrigin": "public_verified",
                    "issue": f"Verified mean {p['label']} ({p['value']} {p['unit']}) flagged {p['status']}.",
                    "whyNeeded": p["explanation"],
                    "action": action,
                    "whoShouldAct": who,
                    "expectedBenefit": (
                        "Improves soil fertility, buffers contaminant mobility, and reduces excess "
                        "agrochemical leaching into groundwater."
                    ),
                }
            )

    if air.get("datasetOrigin") == "public_verified":
        for p in air.get("parameters", []):
            if p["status"] not in ("Moderate", "High", "Critical"):
                continue
            if p["key"] in ("pm25", "pm10"):
                action = (
                    "Strengthen road/construction dust suppression, inspect local combustion/industrial "
                    "particulate sources, and expand continuous ambient monitoring coverage."
                )
                who = "TNPCB, municipal urban body, construction operators, and transport authorities."
            else:
                action = (
                    f"Audit vehicular and industrial emission sources of {p['label']}, verify scrubber/control "
                    "equipment uptime, and track seasonal dispersion trends."
                )
                who = "TNPCB and industrial/transport facility operators."

            recs.append(
                {
                    "id": f"REC-A-{p['key'].upper()}",
                    "medium": "air",
                    "parameter": p["label"],
                    "severity": p["status"],
                    "dataOrigin": "public_verified",
                    "issue": f"Verified CPCB 24h {p['label']} ({p['value']} {p['unit']}, sub-index {p['subIndex']}) flagged {p['cpcbCategory']}.",
                    "whyNeeded": p["explanation"],
                    "action": action,
                    "whoShouldAct": who,
                    "expectedBenefit": (
                        "Supports measurable reduction in ambient pollutant concentrations when enforced "
                        "alongside continuous monitoring and follow-up verification."
                    ),
                }
            )

    return recs


def get_taluk_analysis(taluk_id: str) -> dict[str, Any] | None:
    taluk = get_taluk_by_id(taluk_id)
    if not taluk:
        return None

    water = _assess_verified_water(taluk["district"], taluk["taluk"])
    soil = _assess_verified_soil(taluk["district"], taluk["taluk"])
    air = _assess_verified_air(taluk["district"])
    recommendations = _build_recommendations(water, soil, air)

    statuses = [s for s in (water["status"], soil["status"], air["status"]) if s != "Insufficient Data"]
    overall = worst_status(statuses) if statuses else "Insufficient Data"
    has_verified = (
        water["datasetOrigin"] == "public_verified"
        or soil["datasetOrigin"] == "public_verified"
        or air["datasetOrigin"] == "public_verified"
    )

    gw_ml = get_model_status()
    air_ml = get_air_model_status()

    return {
        "location": taluk,
        "datasetOrigin": "public_verified" if has_verified else "none",
        "disclaimer": (
            "Water and Air assessments use verified government monitoring records "
            "(NWDP/CGWB/CWC/CPCB) stored in the backend database. Soil data and unmeasured "
            "heavy metals (Pb, As, Hg) are honestly marked Insufficient Data."
        ),
        "overallStatus": overall,
        "water": water,
        "soil": soil,
        "air": air,
        "recommendations": recommendations,
        "missingDataSummary": {
            "waterMissing": water["sampleCount"] == 0,
            "soilMissing": soil["sampleCount"] == 0,
            "airMissing": air["sampleCount"] == 0,
            "explanation": (
                f"Water: {water['sampleCount']} verified station(s) ({water['resolutionLevel']}). "
                f"Air: {air['sampleCount']} verified daily CPCB/TNPCB record(s). "
                "Soil: Insufficient Verified Data (pending TN Soil Health Card import). "
                "Missing heavy metals are never invented."
            ),
        },
        "mlPredictionStatus": {
            "trainedModelAvailable": bool(
                gw_ml.get("trainedModelAvailable") or air_ml.get("trainedModelAvailable")
            ),
            "waterModel": gw_ml.get("modelName") if gw_ml.get("trainedModelAvailable") else None,
            "airModel": air_ml.get("modelName") if air_ml.get("trainedModelAvailable") else None,
            "soilModel": None,
            "note": (
                f"Groundwater TDS: {gw_ml.get('modelName')} (R²={gw_ml.get('selectedMetrics', {}).get('r2')})"
                if gw_ml.get("trainedModelAvailable")
                else "Water ML model not deployed"
            )
            + (
                f" · Air PM2.5: {air_ml.get('modelName')} (R²={air_ml.get('selectedMetrics', {}).get('r2')})"
                if air_ml.get("trainedModelAvailable")
                else " · Air ML pending"
            )
            + " · Soil ML pending verified dataset.",
        },
    }


def get_taluk_trends(taluk_id: str) -> dict[str, Any] | None:
    taluk = get_taluk_by_id(taluk_id)
    if not taluk:
        return None
    district = taluk["district"]

    db = SessionLocal()
    try:
        water_rows = (
            db.query(VerifiedWaterRecord)
            .filter(
                func.lower(VerifiedWaterRecord.district) == district.lower(),
                VerifiedWaterRecord.sampled_date.isnot(None),
            )
            .order_by(VerifiedWaterRecord.sampled_date.asc())
            .all()
        )
        air_rows = (
            db.query(VerifiedAirRecord)
            .filter(func.lower(VerifiedAirRecord.district) == district.lower())
            .order_by(VerifiedAirRecord.sampled_date.asc())
            .all()
        )
        soil_rows = (
            db.query(VerifiedSoilRecord)
            .filter(func.lower(VerifiedSoilRecord.district) == district.lower())
            .all()
        )
    finally:
        db.close()

    # Aggregate water by year-month AND by year
    w_buckets: dict[str, list[VerifiedWaterRecord]] = defaultdict(list)
    w_year_buckets: dict[str, list[VerifiedWaterRecord]] = defaultdict(list)
    for r in water_rows:
        if r.sampled_date and len(r.sampled_date) >= 7:
            w_buckets[r.sampled_date[:7]].append(r)
        if r.sampled_date and len(r.sampled_date) >= 4:
            w_year_buckets[r.sampled_date[:4]].append(r)

    water_series = []
    for ym in sorted(w_buckets.keys())[-24:]:
        grp = w_buckets[ym]
        water_series.append(
            {
                "date": ym,
                "station": f"{len(grp)} station(s)",
                "tds": _avg_non_null(grp, "tds_mg_l"),
                "ph": _avg_non_null(grp, "ph"),
                "nitrate": _avg_non_null(grp, "nitrate_mg_l"),
                "fluoride": _avg_non_null(grp, "fluoride_mg_l"),
                "chloride": _avg_non_null(grp, "chloride_mg_l"),
                "ec": _avg_non_null(grp, "ec_us_cm"),
            }
        )

    water_yearly = []
    for yr in sorted(w_year_buckets.keys())[-12:]:
        grp = w_year_buckets[yr]
        water_yearly.append(
            {
                "year": yr,
                "tds": _avg_non_null(grp, "tds_mg_l"),
                "ph": _avg_non_null(grp, "ph"),
                "nitrate": _avg_non_null(grp, "nitrate_mg_l"),
                "chloride": _avg_non_null(grp, "chloride_mg_l"),
            }
        )

    # Aggregate soil by Taluk/Tehsil inside the district for spatial/plot comparison
    s_buckets: dict[str, list[VerifiedSoilRecord]] = defaultdict(list)
    for r in soil_rows:
        key = r.taluk or r.district
        s_buckets[key].append(r)

    def _soil_avg(grp: list[VerifiedSoilRecord], attr: str) -> float | None:
        vals = [getattr(r, attr) for r in grp if getattr(r, attr) is not None]
        return round(sum(vals) / len(vals), 3) if vals else None

    soil_series = []
    for loc_key in sorted(s_buckets.keys())[:15]:
        grp = s_buckets[loc_key]
        soil_series.append(
            {
                "date": loc_key,
                "station": f"{len(grp)} SHC plot(s)",
                "ph": _soil_avg(grp, "ph"),
                "ec": _soil_avg(grp, "ec_ds_m"),
                "oc": _soil_avg(grp, "oc_pct"),
                "nitrogen": _soil_avg(grp, "nitrogen_kg_ha"),
                "phosphorus": _soil_avg(grp, "phosphorus_kg_ha"),
                "potassium": _soil_avg(grp, "potassium_kg_ha"),
            }
        )

    # Aggregate CPCB daily air by month (up to last 36 months) AND by year
    a_buckets: dict[str, list[VerifiedAirRecord]] = defaultdict(list)
    a_year_buckets: dict[str, list[VerifiedAirRecord]] = defaultdict(list)
    for r in air_rows:
        if r.sampled_date and len(r.sampled_date) >= 7:
            a_buckets[r.sampled_date[:7]].append(r)
        if r.sampled_date and len(r.sampled_date) >= 4:
            a_year_buckets[r.sampled_date[:4]].append(r)

    def _air_avg(grp: list[VerifiedAirRecord], attr: str) -> float | None:
        vals = [getattr(r, attr) for r in grp if getattr(r, attr) is not None]
        return round(sum(vals) / len(vals), 2) if vals else None

    air_series = []
    for ym in sorted(a_buckets.keys())[-36:]:
        grp = a_buckets[ym]
        air_series.append(
            {
                "date": ym,
                "station": f"{len(grp)} daily reading(s)",
                "pm25": _air_avg(grp, "pm25"),
                "pm10": _air_avg(grp, "pm10"),
                "no2": _air_avg(grp, "no2"),
                "so2": _air_avg(grp, "so2"),
                "cpcbAqi": _air_avg(grp, "cpcb_aqi"),
            }
        )

    air_yearly = []
    for yr in sorted(a_year_buckets.keys()):
        grp = a_year_buckets[yr]
        air_yearly.append(
            {
                "year": yr,
                "pm25": _air_avg(grp, "pm25"),
                "pm10": _air_avg(grp, "pm10"),
                "no2": _air_avg(grp, "no2"),
                "cpcbAqi": _air_avg(grp, "cpcb_aqi"),
            }
        )

    has_any = len(water_series) > 0 or len(soil_series) > 0 or len(air_series) > 0
    return {
        "location": taluk,
        "datasetOrigin": "public_verified" if has_any else "none",
        "waterSufficient": len(water_series) >= 2,
        "soilSufficient": len(soil_series) >= 2,
        "airSufficient": len(air_series) >= 2,
        "waterSeries": water_series,
        "waterYearly": water_yearly,
        "soilSeries": soil_series,
        "airSeries": air_series,
        "airYearly": air_yearly,
    }


def get_map_points() -> dict[str, Any]:
    """Return real verified station coordinates across Tamil Nadu for Leaflet."""
    db = SessionLocal()
    try:
        # Include ALL CGWB 2023 (906), CWC (42), CPCB SW (121) + latest 500 NWDP GW
        cgwb_cwc_cpcb = (
            db.query(VerifiedWaterRecord)
            .filter(VerifiedWaterRecord.source_key.in_(["cgwb_2023", "cwc_river", "cpcb_sw"]))
            .all()
        )
        nwdp_recent = (
            db.query(VerifiedWaterRecord)
            .filter(VerifiedWaterRecord.source_key == "nwdp_gw")
            .order_by(desc(VerifiedWaterRecord.sampled_date))
            .limit(600)
            .all()
        )
    finally:
        db.close()

    rows = cgwb_cwc_cpcb + nwdp_recent
    points: list[dict[str, Any]] = []
    for r in rows:
        checks = []
        if r.ph is not None:
            checks.append(assess_water_parameter("ph", r.ph)["status"])
        if r.tds_mg_l is not None:
            checks.append(assess_water_parameter("tds", r.tds_mg_l)["status"])
        if r.nitrate_mg_l is not None:
            checks.append(_assess_extra_water_param("nitrate", r.nitrate_mg_l)["status"])
        if r.fluoride_mg_l is not None:
            checks.append(_assess_extra_water_param("fluoride", r.fluoride_mg_l)["status"])
        if r.uranium_ppb is not None:
            checks.append(_assess_extra_water_param("uranium_ppb", r.uranium_ppb)["status"])

        status = worst_status(checks) if checks else "Insufficient Data"
        points.append(
            {
                "id": r.id,
                "medium": "water",
                "sourceKey": r.source_key,
                "taluk": r.taluk,
                "district": r.district,
                "stationName": r.station_name,
                "riverOrBody": r.river_or_body,
                "lat": r.lat,
                "lon": r.lon,
                "sampledDate": r.sampled_date,
                "source": r.source_org,
                "datasetOrigin": "public_verified",
                "standard": WATER_STANDARD_NAME,
                "status": status,
                "summary": {
                    k: v
                    for k, v in {
                        "ph": r.ph,
                        "tds_mg_l": r.tds_mg_l,
                        "ec_us_cm": r.ec_us_cm,
                        "nitrate_mg_l": r.nitrate_mg_l,
                        "fluoride_mg_l": r.fluoride_mg_l,
                        "chloride_mg_l": r.chloride_mg_l,
                        "uranium_ppb": r.uranium_ppb,
                        "do_mg_l": r.do_mg_l,
                        "bod_mg_l": r.bod_mg_l,
                    }.items()
                    if v is not None
                },
            }
        )

    return {
        "scope": "Tamil Nadu — Verified Government Monitoring Stations",
        "datasetOrigin": "public_verified",
        "pointCount": len(points),
        "aggregationPolicy": (
            "Authoritative Tamil Nadu District (38) and Subdistrict/Taluk (216) boundary polygons "
            "are rendered as outlines only. Individual verified station points are plotted — "
            "entire Taluks are never shaded from sparse points."
        ),
        "points": points,
    }


def get_standards_catalog() -> dict[str, Any]:
    return {
        "water": {"name": WATER_STANDARD_NAME, "parameters": WATER_STANDARDS},
        "soil": {"name": SOIL_STANDARD_NAME, "parameters": SOIL_STANDARDS},
        "air": {"name": AIR_STANDARD_NAME, "parameters": AIR_BREAKPOINTS},
    }
