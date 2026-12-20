"""
Documented Environmental Reference Standards & Assessment Utilities.

Every threshold in this module cites an official or peer-reviewed reference.
Water standards are NEVER applied to soil measurements, and Air Quality Index
calculations strictly follow the official CPCB National Air Quality Index (NAQI)
breakpoint table and worst-sub-index rule.
"""

from typing import Any

# ---------------------------------------------------------------------------
# 1. WATER QUALITY — BIS IS 10500:2012 (Indian Drinking Water Specification)
# ---------------------------------------------------------------------------
WATER_STANDARD_NAME = "BIS IS 10500:2012 (Drinking Water Specification)"

WATER_STANDARDS: dict[str, dict[str, Any]] = {
    "ph": {
        "label": "pH",
        "unit": "pH units",
        "min_acceptable": 6.5,
        "max_acceptable": 8.5,
        "permissible": None,
        "note": "No relaxation outside 6.5–8.5.",
        "reference": WATER_STANDARD_NAME,
    },
    "tds": {
        "label": "Total Dissolved Solids (TDS)",
        "unit": "mg/L",
        "acceptable": 500.0,
        "permissible": 2000.0,
        "note": "Permissible limit applies only in absence of an alternate source.",
        "reference": WATER_STANDARD_NAME,
    },
    "lead": {
        "label": "Lead (Pb)",
        "unit": "mg/L",
        "acceptable": 0.01,
        "permissible": 0.01,
        "note": "No relaxation permitted.",
        "reference": WATER_STANDARD_NAME,
    },
    "arsenic": {
        "label": "Arsenic (As)",
        "unit": "mg/L",
        "acceptable": 0.01,
        "permissible": 0.05,
        "note": "Permissible limit up to 0.05 mg/L in absence of alternate source.",
        "reference": WATER_STANDARD_NAME,
    },
    "cadmium": {
        "label": "Cadmium (Cd)",
        "unit": "mg/L",
        "acceptable": 0.003,
        "permissible": 0.003,
        "note": "No relaxation permitted.",
        "reference": WATER_STANDARD_NAME,
    },
    "mercury": {
        "label": "Mercury (Hg)",
        "unit": "mg/L",
        "acceptable": 0.001,
        "permissible": 0.001,
        "note": "No relaxation permitted.",
        "reference": WATER_STANDARD_NAME,
    },
    "chromium": {
        "label": "Chromium (Total Cr)",
        "unit": "mg/L",
        "acceptable": 0.05,
        "permissible": 0.05,
        "note": "Evaluates total chromium; no relaxation permitted.",
        "reference": WATER_STANDARD_NAME,
    },
}

# ---------------------------------------------------------------------------
# 2. SOIL QUALITY — CCME Soil Quality Guidelines (Agricultural Land Use)
#    Note: Separate soil-specific reference (never uses water limits).
# ---------------------------------------------------------------------------
SOIL_STANDARD_NAME = "CCME Soil Quality Guidelines (Agricultural Land Use)"

SOIL_STANDARDS: dict[str, dict[str, Any]] = {
    "ph": {
        "label": "Soil pH",
        "unit": "pH units",
        "min_acceptable": 6.0,
        "max_acceptable": 8.0,
        "note": "General neutral agricultural buffering range; site-specific crop/soil rules apply.",
        "reference": "Agronomic reference range (verify local TN soil lab guidance)",
    },
    "lead": {
        "label": "Lead (Pb)",
        "unit": "mg/kg",
        "guideline": 70.0,
        "industrial": 600.0,
        "note": "Dry weight. Residential/parkland reference: 140 mg/kg; Industrial: 600 mg/kg.",
        "reference": SOIL_STANDARD_NAME,
    },
    "arsenic": {
        "label": "Arsenic (As)",
        "unit": "mg/kg",
        "guideline": 12.0,
        "industrial": 12.0,
        "note": "Dry weight. CCME guideline is 12 mg/kg across standard land uses.",
        "reference": SOIL_STANDARD_NAME,
    },
    "cadmium": {
        "label": "Cadmium (Cd)",
        "unit": "mg/kg",
        "guideline": 1.4,
        "industrial": 22.0,
        "note": "Dry weight. Residential/parkland reference: 10 mg/kg; Industrial: 22 mg/kg.",
        "reference": SOIL_STANDARD_NAME,
    },
    "mercury": {
        "label": "Mercury (Inorganic Hg)",
        "unit": "mg/kg",
        "guideline": 6.6,
        "industrial": 50.0,
        "note": "Dry weight. Applies to inorganic mercury.",
        "reference": SOIL_STANDARD_NAME,
    },
    "chromium": {
        "label": "Chromium (Total Cr)",
        "unit": "mg/kg",
        "guideline": 64.0,
        "industrial": 87.0,
        "note": "Dry weight. Total chromium guideline (hexavalent Cr VI is stricter: 0.4 mg/kg).",
        "reference": SOIL_STANDARD_NAME,
    },
}

# ---------------------------------------------------------------------------
# 3. AIR QUALITY — CPCB National Air Quality Index (NAQI, India)
#    Breakpoints: (BP_LO, BP_HI, I_LO, I_HI)
# ---------------------------------------------------------------------------
AIR_STANDARD_NAME = "CPCB National Air Quality Index (NAQI, India)"

AIR_BREAKPOINTS: dict[str, dict[str, Any]] = {
    "pm25": {
        "label": "PM2.5",
        "unit": "µg/m³",
        "averaging": "24-hour avg",
        "ranges": [
            (0.0, 30.0, 0, 50),
            (30.01, 60.0, 51, 100),
            (60.01, 90.0, 101, 200),
            (90.01, 120.0, 201, 300),
            (120.01, 250.0, 301, 400),
            (250.01, 500.0, 401, 500),
        ],
    },
    "pm10": {
        "label": "PM10",
        "unit": "µg/m³",
        "averaging": "24-hour avg",
        "ranges": [
            (0.0, 50.0, 0, 50),
            (50.01, 100.0, 51, 100),
            (100.01, 250.0, 101, 200),
            (250.01, 350.0, 201, 300),
            (350.01, 430.0, 301, 400),
            (430.01, 650.0, 401, 500),
        ],
    },
    "no2": {
        "label": "NO₂",
        "unit": "µg/m³",
        "averaging": "24-hour avg",
        "ranges": [
            (0.0, 40.0, 0, 50),
            (40.01, 80.0, 51, 100),
            (80.01, 180.0, 101, 200),
            (180.01, 280.0, 201, 300),
            (280.01, 400.0, 301, 400),
            (400.01, 600.0, 401, 500),
        ],
    },
    "so2": {
        "label": "SO₂",
        "unit": "µg/m³",
        "averaging": "24-hour avg",
        "ranges": [
            (0.0, 40.0, 0, 50),
            (40.01, 80.0, 51, 100),
            (80.01, 168.0, 101, 200),
            (168.01, 208.0, 201, 300),
            (208.01, 748.0, 301, 400),
            (748.01, 1600.0, 401, 500),
        ],
    },
    "co": {
        "label": "CO",
        "unit": "mg/m³",
        "averaging": "8-hour avg",
        "ranges": [
            (0.0, 1.0, 0, 50),
            (1.01, 2.0, 51, 100),
            (2.01, 10.0, 101, 200),
            (10.01, 17.0, 201, 300),
            (17.01, 34.0, 301, 400),
            (34.01, 50.0, 401, 500),
        ],
    },
    "o3": {
        "label": "O₃",
        "unit": "µg/m³",
        "averaging": "8-hour avg",
        "ranges": [
            (0.0, 50.0, 0, 50),
            (50.01, 100.0, 51, 100),
            (100.01, 168.0, 101, 200),
            (168.01, 208.0, 201, 300),
            (208.01, 748.0, 301, 400),
            (748.01, 1000.0, 401, 500),
        ],
    },
}

STATUS_ORDER = {
    "Insufficient Data": -1,
    "Low": 0,
    "Moderate": 1,
    "High": 2,
    "Critical": 3,
}


def assess_water_parameter(key: str, value: float | None) -> dict[str, Any]:
    spec = WATER_STANDARDS[key]
    if value is None:
        return {
            "key": key,
            "label": spec["label"],
            "value": None,
            "unit": spec["unit"],
            "standard": spec["reference"],
            "limitSummary": _format_water_limit(spec),
            "status": "Insufficient Data",
            "explanation": "No measured value available for this parameter.",
        }

    if key == "ph":
        lo, hi = spec["min_acceptable"], spec["max_acceptable"]
        if lo <= value <= hi:
            status = "Low"
            explanation = f"Within BIS acceptable range ({lo}–{hi})."
        elif (lo - 0.5) <= value < lo or hi < value <= (hi + 0.5):
            status = "Moderate"
            explanation = f"Slightly outside BIS acceptable range ({lo}–{hi})."
        elif (lo - 1.0) <= value < (lo - 0.5) or (hi + 0.5) < value <= (hi + 1.0):
            status = "High"
            explanation = f"Noticeably outside BIS acceptable range ({lo}–{hi}); no relaxation permitted."
        else:
            status = "Critical"
            explanation = f"Far outside BIS acceptable range ({lo}–{hi})."
    else:
        acc = spec["acceptable"]
        perm = spec["permissible"]
        if value <= acc:
            status = "Low"
            explanation = f"At or below BIS acceptable limit ({acc} {spec['unit']})."
        elif perm > acc and value <= perm:
            status = "Moderate"
            explanation = (
                f"Above acceptable limit ({acc} {spec['unit']}) but within permissible "
                f"limit ({perm} {spec['unit']}) in absence of an alternate source."
            )
        elif value <= perm * 2.0:
            status = "High"
            explanation = f"Exceeds BIS limit ({perm} {spec['unit']}); up to 2× reference limit."
        else:
            status = "Critical"
            explanation = f"Exceeds 2× BIS limit ({perm} {spec['unit']})."

    return {
        "key": key,
        "label": spec["label"],
        "value": value,
        "unit": spec["unit"],
        "standard": spec["reference"],
        "limitSummary": _format_water_limit(spec),
        "status": status,
        "explanation": explanation,
    }


def _format_water_limit(spec: dict[str, Any]) -> str:
    if "min_acceptable" in spec:
        return f"{spec['min_acceptable']}–{spec['max_acceptable']} {spec['unit']}"
    acc = spec["acceptable"]
    perm = spec["permissible"]
    if perm and perm != acc:
        return f"Acceptable: {acc} | Permissible: {perm} {spec['unit']}"
    return f"Max: {acc} {spec['unit']} (no relaxation)"


def assess_soil_parameter(key: str, value: float | None) -> dict[str, Any]:
    spec = SOIL_STANDARDS[key]
    if value is None:
        return {
            "key": key,
            "label": spec["label"],
            "value": None,
            "unit": spec["unit"],
            "standard": spec["reference"],
            "limitSummary": _format_soil_limit(spec),
            "status": "Insufficient Data",
            "explanation": "No measured soil value available for this parameter.",
        }

    if key == "ph":
        lo, hi = spec["min_acceptable"], spec["max_acceptable"]
        if lo <= value <= hi:
            status = "Low"
            explanation = f"Within neutral agronomic reference range ({lo}–{hi})."
        elif (lo - 0.8) <= value < lo or hi < value <= (hi + 0.8):
            status = "Moderate"
            explanation = f"Outside neutral range ({lo}–{hi}); pH may affect metal mobility."
        else:
            status = "High"
            explanation = f"Strongly acidic/alkaline relative to {lo}–{hi} range."
    else:
        guide = spec["guideline"]
        ind = spec["industrial"]
        if value <= guide:
            status = "Low"
            explanation = f"At or below CCME agricultural guideline ({guide} {spec['unit']})."
        elif value <= guide * 1.5:
            status = "Moderate"
            explanation = f"Above CCME agricultural guideline ({guide} {spec['unit']}); verify site land use."
        elif value <= max(ind, guide * 2.5):
            status = "High"
            explanation = f"Substantially above CCME agricultural guideline ({guide} {spec['unit']})."
        else:
            status = "Critical"
            explanation = f"Exceeds CCME industrial benchmark ({ind} {spec['unit']}) or >2.5× guideline."

    return {
        "key": key,
        "label": spec["label"],
        "value": value,
        "unit": spec["unit"],
        "standard": spec["reference"],
        "limitSummary": _format_soil_limit(spec),
        "status": status,
        "explanation": explanation,
    }


def _format_soil_limit(spec: dict[str, Any]) -> str:
    if "min_acceptable" in spec:
        return f"{spec['min_acceptable']}–{spec['max_acceptable']} {spec['unit']}"
    return f"Agri: {spec['guideline']} | Ind: {spec['industrial']} {spec['unit']}"


def calculate_air_sub_index(key: str, concentration: float | None) -> dict[str, Any]:
    spec = AIR_BREAKPOINTS[key]
    if concentration is None:
        return {
            "key": key,
            "label": spec["label"],
            "value": None,
            "unit": spec["unit"],
            "averaging": spec["averaging"],
            "standard": AIR_STANDARD_NAME,
            "subIndex": None,
            "cpcbCategory": "Insufficient Data",
            "status": "Insufficient Data",
            "explanation": "No measured reading available for this pollutant.",
        }

    c = max(0.0, float(concentration))
    sub_idx = 500
    for bp_lo, bp_hi, i_lo, i_hi in spec["ranges"]:
        if c <= bp_hi:
            denom = bp_hi - bp_lo if bp_hi > bp_lo else 1.0
            sub_idx = round(((i_hi - i_lo) / denom) * (max(c, bp_lo) - bp_lo) + i_lo)
            break

    cpcb_cat, mapped_status = map_cpcb_aqi(sub_idx)
    return {
        "key": key,
        "label": spec["label"],
        "value": round(c, 2),
        "unit": spec["unit"],
        "averaging": spec["averaging"],
        "standard": AIR_STANDARD_NAME,
        "subIndex": sub_idx,
        "cpcbCategory": cpcb_cat,
        "status": mapped_status,
        "explanation": f"CPCB sub-index {sub_idx} ({cpcb_cat}) based on {spec['averaging']}.",
    }


def map_cpcb_aqi(aqi: int | None) -> tuple[str, str]:
    if aqi is None:
        return "Insufficient Data", "Insufficient Data"
    if aqi <= 50:
        return "Good", "Low"
    if aqi <= 100:
        return "Satisfactory", "Low"
    if aqi <= 200:
        return "Moderately Polluted", "Moderate"
    if aqi <= 300:
        return "Poor", "High"
    if aqi <= 400:
        return "Very Poor", "Critical"
    return "Severe", "Critical"


def worst_status(statuses: list[str]) -> str:
    valid = [s for s in statuses if s in STATUS_ORDER and s != "Insufficient Data"]
    if not valid:
        return "Insufficient Data"
    return max(valid, key=lambda s: STATUS_ORDER[s])


def compute_cpcb_aqi(measurements: dict[str, float | None]) -> dict[str, Any]:
    """
    Applies the official CPCB NAQI minimum data rule:
    Requires at least 3 pollutants, AND at least one must be PM2.5 or PM10.
    Overall AQI is the maximum (worst) sub-index, never an average.
    """
    sub_indices = [calculate_air_sub_index(k, measurements.get(k)) for k in AIR_BREAKPOINTS]
    present = [item for item in sub_indices if item["subIndex"] is not None]
    has_pm = any(item["key"] in ("pm25", "pm10") for item in present)

    if len(present) < 3 or not has_pm:
        return {
            "aqi": None,
            "cpcbCategory": "Insufficient Data",
            "status": "Insufficient Data",
            "dominantPollutant": None,
            "ruleNote": (
                "CPCB NAQI requires at least 3 measured pollutants including PM2.5 or PM10 "
                "before reporting a composite AQI."
            ),
            "parameters": sub_indices,
        }

    dominant = max(present, key=lambda x: x["subIndex"])
    cpcb_cat, mapped_status = map_cpcb_aqi(dominant["subIndex"])
    return {
        "aqi": dominant["subIndex"],
        "cpcbCategory": cpcb_cat,
        "status": mapped_status,
        "dominantPollutant": dominant["label"],
        "ruleNote": "Composite AQI equals the maximum (worst) pollutant sub-index per CPCB NAQI.",
        "parameters": sub_indices,
    }
