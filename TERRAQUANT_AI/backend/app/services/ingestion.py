"""Central verified environmental dataset ingestion & SQLite import pipeline.

Processes unmodified raw government files in datasets/raw/ into clean
datasets/processed/ CSVs + ingestion_manifest.json, AND imports them into
dedicated `verified_water_records` and `verified_air_records` tables in the
SQLAlchemy database (strictly isolated from `sample_testing`).
"""

from __future__ import annotations

import csv
from datetime import datetime, timezone
import io
import json
from pathlib import Path
import zipfile

from app.db.database import Base, SessionLocal, engine
from app.db.models import VerifiedAirRecord, VerifiedSoilRecord, VerifiedWaterRecord
from app.services.gis import find_district_polygon

PROJECT_ROOT = Path(__file__).resolve().parents[3]
RAW_DIR = PROJECT_ROOT / "datasets" / "raw"
PROCESSED_DIR = PROJECT_ROOT / "datasets" / "processed"

CITY_TO_DISTRICT = {
    "ariyalur": "Ariyalur",
    "chengalpattu": "Chengalpattu",
    "chennai": "Chennai",
    "coimbatore": "Coimbatore",
    "cuddalore": "Cuddalore",
    "dindigul": "Dindigul",
    "gummidipoondi": "Tiruvallur",
    "hosur": "Krishnagiri",
    "kanchipuram": "Kanchipuram",
    "karur": "Karur",
    "madurai": "Madurai",
    "nagapattinam": "Nagapattinam",
    "namakkal": "Namakkal",
    "ooty": "The Nilgiris",
    "palkalaiperur": "Tiruchirappalli",
    "perundurai": "Erode",
    "pudukottai": "Pudukkottai",
    "ramanathapuram": "Ramanathapuram",
    "ranipet": "Ranipet",
    "salem": "Salem",
    "thanjavur": "Thanjavur",
    "thoothukudi": "Thoothukudi",
    "tiruchirappalli": "Tiruchirappalli",
    "tirunelveli": "Tirunelveli",
    "tirupur": "Tiruppur",
    "vellore": "Vellore",
    "virudhunagar": "Virudhunagar",
}


def _to_float(val) -> float | None:
    if val is None:
        return None
    s = str(val).strip()
    if s == "" or s in ("-", "BDL", "#REF!", "NA", "N/A", "null", "None"):
        return None
    try:
        num = float(s)
        return num if num == num else None  # drop NaN
    except ValueError:
        return None


def _to_int(val) -> int | None:
    f = _to_float(val)
    return int(round(f)) if f is not None else None


def _norm_district(name: str | None) -> str:
    if not name:
        return "Unknown"
    s = str(name).strip()
    fixes = {
        "Kanyakumari": "Kanniyakumari",
        "Kaniyakumari": "Kanniyakumari",
        "Tirupur": "Tiruppur",
        "Tirupathur": "Tirupattur",
        "Thiruvallur": "Tiruvallur",
        "Trivallur": "Tiruvallur",
        "Thiruvarur": "Tiruvarur",
        "Thiruvannamalai": "Tiruvannamalai",
        "Tiruvannamala": "Tiruvannamalai",
        "Tuticorin": "Thoothukudi",
        "Thoothukkudi": "Thoothukudi",
        "Nilgiris": "The Nilgiris",
        "Nilgiri": "The Nilgiris",
        "The Nilgiris": "The Nilgiris",
        "Villupuram": "Viluppuram",
        "Kancheepuram": "Kanchipuram",
        "Pudukottai": "Pudukkottai",
        "Pudukkotai": "Pudukkottai",
        "Nagapattinum": "Nagapattinam",
        "Dharampuri": "Dharmapuri",
        "Sivagangai": "Sivaganga",
        "Tiruchirapalli": "Tiruchirappalli",
        "Tiruchchirappli": "Tiruchirappalli",
        "Trichy": "Tiruchirappalli",
        "Triunelveli": "Tirunelveli",
        "Namakal": "Namakkal",
        "Peramballur": "Perambalur",
        "Teni": "Theni",
        "Virudunagar": "Virudhunagar",
    }
    titled = " ".join(s.split()).title()
    return fixes.get(titled, fixes.get(s, titled))


def _ingest_cgwb_2023() -> tuple[list[VerifiedWaterRecord], dict]:
    path = RAW_DIR / "CGWB_GW_Quality_2023.geojson"
    if not path.exists():
        return [], {}
    data = json.loads(path.read_text(encoding="utf-8"))
    tn_all = [
        f
        for f in data.get("features", [])
        if str((f.get("properties") or {}).get("State", "")).strip().lower() == "tamil nadu"
    ]
    rows_out = []
    db_rows: list[VerifiedWaterRecord] = []
    dropped = 0
    for f in tn_all:
        p = f.get("properties") or {}
        if p.get("location_check") not in ("ok", "ok_coast"):
            dropped += 1
            continue
        geom = f.get("geometry") or {}
        coords = geom.get("coordinates") or []
        if len(coords) < 2:
            dropped += 1
            continue
        lon, lat = _to_float(coords[0]), _to_float(coords[1])
        if lat is None or lon is None:
            dropped += 1
            continue
        sno = p.get("S. No.")
        dist = _norm_district(p.get("District"))
        loc = str(p.get("Location") or f"Well {sno}").strip()
        rec_id = f"cgwb2023-{sno}"
        ec = _to_float(p.get("EC (µS/cm at 25 °C)"))
        row = {
            "id": rec_id,
            "state": "Tamil Nadu",
            "district": dist,
            "location": loc,
            "year": p.get("Year"),
            "lat": round(lat, 6),
            "lon": round(lon, 6),
            "ph": _to_float(p.get("pH")),
            "ec_us_cm": ec,
            "chloride_mg_l": _to_float(p.get("Cl (mg/L)")),
            "fluoride_mg_l": _to_float(p.get("F (mg/L)")),
            "sulphate_mg_l": _to_float(p.get("SO4 (mg/L)")),
            "nitrate_mg_l": _to_float(p.get("NO3 (mg/L)")),
            "total_hardness_mg_l": _to_float(p.get("Total Hardness (mg/L)")),
            "calcium_mg_l": _to_float(p.get("Ca (mg/L)")),
            "magnesium_mg_l": _to_float(p.get("Mg (mg/L)")),
            "sodium_mg_l": _to_float(p.get("Na (mg/L)")),
            "potassium_mg_l": _to_float(p.get("K (mg/L)")),
            "uranium_ppb": _to_float(p.get("U (ppb)")),
            "iron_ppm": _to_float(p.get("Fe (ppm)")),
            "arsenic_ppb": _to_float(p.get("As (ppb)")),
        }
        rows_out.append(row)
        db_rows.append(
            VerifiedWaterRecord(
                id=rec_id,
                source_key="cgwb_2023",
                source_org="Central Ground Water Board (CGWB) — Pre-Monsoon 2023",
                station_name=loc,
                state="Tamil Nadu",
                district=dist,
                taluk=None,
                river_or_body="Unconfined Aquifer Groundwater",
                lat=round(lat, 6),
                lon=round(lon, 6),
                sampled_date="2023-05-01",
                sample_count=1,
                ph=row["ph"],
                tds_mg_l=None,
                ec_us_cm=row["ec_us_cm"],
                nitrate_mg_l=row["nitrate_mg_l"],
                fluoride_mg_l=row["fluoride_mg_l"],
                chloride_mg_l=row["chloride_mg_l"],
                sulphate_mg_l=row["sulphate_mg_l"],
                total_hardness_mg_l=row["total_hardness_mg_l"],
                uranium_ppb=row["uranium_ppb"],
                data_origin="public_verified",
            )
        )

    out_csv = PROCESSED_DIR / "tn_cgwb_2023_verified.csv"
    if rows_out:
        with out_csv.open("w", newline="", encoding="utf-8") as fh:
            w = csv.DictWriter(fh, fieldnames=list(rows_out[0].keys()))
            w.writeheader()
            w.writerows(rows_out)

    meta = {
        "rawFile": path.name,
        "processedFile": out_csv.name,
        "source": "Central Ground Water Board (CGWB) Ground Water Quality Report 2023",
        "sourceUrl": "https://cgwb.gov.in/en/ground-water-quality",
        "mirrorUrl": "https://data.bharatlas.com/water/gw-quality-cgwb-2023/CGWB_GW_Quality_2023.cd5cd4b8.geojson",
        "rawTamilNaduRows": len(tn_all),
        "verifiedTamilNaduRows": len(rows_out),
        "droppedInvalidCoordinates": dropped,
        "districtsCovered": len({r["district"] for r in rows_out}),
        "nonNullUraniumPpb": sum(1 for r in rows_out if r["uranium_ppb"] is not None),
        "nonNullIron": sum(1 for r in rows_out if r["iron_ppm"] is not None),
        "nonNullArsenic": sum(1 for r in rows_out if r["arsenic_ppb"] is not None),
        "dateRange": {"min": "2023", "max": "2023"},
    }
    return db_rows, meta


def _ingest_cwc_river() -> tuple[list[VerifiedWaterRecord], dict]:
    path = RAW_DIR / "CWC_River_Water_Quality.geojson"
    if not path.exists():
        return [], {}
    data = json.loads(path.read_text(encoding="utf-8"))
    tn_all = [
        f
        for f in data.get("features", [])
        if str((f.get("properties") or {}).get("State", "")).strip().lower() == "tamil nadu"
    ]
    rows_out = []
    db_rows: list[VerifiedWaterRecord] = []
    dropped = 0
    for idx, f in enumerate(tn_all):
        p = f.get("properties") or {}
        if p.get("location_check") not in ("ok", "ok_coast"):
            dropped += 1
            continue
        geom = f.get("geometry") or {}
        coords = geom.get("coordinates") or []
        if len(coords) < 2:
            dropped += 1
            continue
        lon, lat = _to_float(coords[0]), _to_float(coords[1])
        if lat is None or lon is None:
            dropped += 1
            continue
        st_name = str(p.get("Station") or f"CWC-{idx}").strip()
        dist = _norm_district(p.get("District"))
        taluk = str(p.get("Tehsil") or "").strip() or None
        if taluk == "-":
            taluk = None
        river = str(p.get("River") or p.get("Local River") or "").strip() or None
        last_s = str(p.get("last_sample") or "")[:10] or None
        rec_id = f"cwc-{idx}-{st_name.lower().replace(' ', '_')[:36]}"
        row = {
            "id": rec_id,
            "station": st_name,
            "district": dist,
            "taluk": taluk,
            "river": river,
            "basin": p.get("Basin"),
            "lat": round(lat, 6),
            "lon": round(lon, 6),
            "samples": _to_int(p.get("samples")),
            "first_sample": str(p.get("first_sample") or "")[:10] or None,
            "last_sample": last_s,
            "ph": _to_float(p.get("Potential of Hydrogen (pH)")),
            "tds_mg_l": _to_float(p.get("Total Dissolved Solids (mg/L)")),
            "ec_us_cm": _to_float(p.get("Electric Conductivity (μS/cm)")),
            "do_mg_l": _to_float(p.get("Dissolved oxygen (mg/L)")),
            "bod_mg_l": _to_float(p.get("Biochemical Oxygen Demand (mg/L)")),
            "nitrate_mg_l": _to_float(p.get("Nitrate (mg/L)")),
            "chloride_mg_l": _to_float(p.get("Chloride (mg/L)")),
            "fluoride_mg_l": _to_float(p.get("Fluoride (mg/L)")),
            "sulphate_mg_l": _to_float(p.get("Sulphate (mg/L)")),
            "total_hardness_mg_l": _to_float(p.get("Total Hardness (mgCaCO3/L)")),
        }
        rows_out.append(row)
        db_rows.append(
            VerifiedWaterRecord(
                id=rec_id,
                source_key="cwc_river",
                source_org="Central Water Commission (CWC) River Water Quality via NWDP",
                station_name=st_name,
                state="Tamil Nadu",
                district=dist,
                taluk=taluk,
                river_or_body=river,
                lat=round(lat, 6),
                lon=round(lon, 6),
                sampled_date=last_s,
                sample_count=row["samples"],
                ph=row["ph"],
                tds_mg_l=row["tds_mg_l"],
                ec_us_cm=row["ec_us_cm"],
                nitrate_mg_l=row["nitrate_mg_l"],
                fluoride_mg_l=row["fluoride_mg_l"],
                chloride_mg_l=row["chloride_mg_l"],
                sulphate_mg_l=row["sulphate_mg_l"],
                total_hardness_mg_l=row["total_hardness_mg_l"],
                do_mg_l=row["do_mg_l"],
                bod_mg_l=row["bod_mg_l"],
                data_origin="public_verified",
            )
        )

    out_csv = PROCESSED_DIR / "tn_cwc_river_verified.csv"
    if rows_out:
        with out_csv.open("w", newline="", encoding="utf-8") as fh:
            w = csv.DictWriter(fh, fieldnames=list(rows_out[0].keys()))
            w.writeheader()
            w.writerows(rows_out)

    meta = {
        "rawFile": path.name,
        "processedFile": out_csv.name,
        "source": "Central Water Commission (CWC) River Water Quality via NWDP",
        "sourceUrl": "https://nwdp.nwic.gov.in/",
        "mirrorUrl": "https://data.bharatlas.com/water/cwc-river-water-quality/CWC_River_Water_Quality.dbb908a9.geojson",
        "rawTamilNaduRows": len(tn_all),
        "verifiedTamilNaduRows": len(rows_out),
        "droppedInvalidCoordinates": dropped,
        "heavyMetalsAvailable": False,
    }
    return db_rows, meta


def _load_existing_water_csvs() -> list[VerifiedWaterRecord]:
    db_rows: list[VerifiedWaterRecord] = []

    nwdp_csv = PROCESSED_DIR / "tn_groundwater_verified.csv"
    if nwdp_csv.exists():
        with nwdp_csv.open("r", encoding="utf-8") as fh:
            for idx, r in enumerate(csv.DictReader(fh)):
                lat = _to_float(r.get("latitude") or r.get("lat"))
                lon = _to_float(r.get("longitude") or r.get("lon"))
                if lat is None or lon is None:
                    continue
                code = str(r.get("station_code") or idx).strip()
                db_rows.append(
                    VerifiedWaterRecord(
                        id=f"nwdp-gw-{code}-{idx}",
                        source_key="nwdp_gw",
                        source_org="NWDP / Tamil Nadu SW GW Groundwater Quality (1972-2025)",
                        station_name=str(r.get("station_name") or code).strip(),
                        state="Tamil Nadu",
                        district=_norm_district(r.get("district")),
                        taluk=(str(r.get("taluk") or "").strip() or None),
                        river_or_body="Groundwater Well",
                        lat=round(lat, 6),
                        lon=round(lon, 6),
                        sampled_date=(str(r.get("last_sample") or "")[:10] or None),
                        sample_count=_to_int(r.get("samples")),
                        ph=_to_float(r.get("ph")),
                        tds_mg_l=_to_float(r.get("tds_mg_l")),
                        ec_us_cm=_to_float(r.get("ec_us_cm")),
                        nitrate_mg_l=_to_float(r.get("nitrate_mg_l")),
                        fluoride_mg_l=_to_float(r.get("fluoride_mg_l")),
                        chloride_mg_l=_to_float(r.get("chloride_mg_l")),
                        sulphate_mg_l=_to_float(r.get("sulphate_mg_l")),
                        total_hardness_mg_l=_to_float(r.get("total_hardness_mg_l")),
                        data_origin="public_verified",
                    )
                )

    cpcb_csv = PROCESSED_DIR / "tn_cpcb_surface_water_verified.csv"
    if cpcb_csv.exists():
        with cpcb_csv.open("r", encoding="utf-8") as fh:
            for idx, r in enumerate(csv.DictReader(fh)):
                lat = _to_float(r.get("latitude") or r.get("lat"))
                lon = _to_float(r.get("longitude") or r.get("lon"))
                if lat is None or lon is None:
                    continue
                code = str(r.get("station_code") or idx).strip()
                db_rows.append(
                    VerifiedWaterRecord(
                        id=f"cpcb-sw-{code}-{idx}",
                        source_key="cpcb_sw",
                        source_org="CPCB Surface Water Quality via NWDP (2021)",
                        station_name=str(r.get("station_name") or code).strip(),
                        state="Tamil Nadu",
                        district=_norm_district(r.get("district")),
                        taluk=(str(r.get("taluk") or "").strip() or None),
                        river_or_body=(str(r.get("water_body") or r.get("river") or "Surface Water").strip()),
                        lat=round(lat, 6),
                        lon=round(lon, 6),
                        sampled_date=(str(r.get("last_sample") or r.get("year") or "2021")[:10] or "2021"),
                        sample_count=_to_int(r.get("samples")),
                        ph=_to_float(r.get("ph")),
                        tds_mg_l=_to_float(r.get("tds_mg_l")),
                        ec_us_cm=_to_float(r.get("ec_us_cm")),
                        nitrate_mg_l=_to_float(r.get("nitrate_mg_l")),
                        fluoride_mg_l=_to_float(r.get("fluoride_mg_l")),
                        do_mg_l=_to_float(r.get("do_mg_l")),
                        bod_mg_l=_to_float(r.get("bod_mg_l")),
                        cadmium_mg_l=_to_float(r.get("cadmium_mg_l")),
                        chromium_mg_l=_to_float(r.get("chromium_mg_l")),
                        iron_mg_l=_to_float(r.get("iron_mg_l")),
                        zinc_mg_l=_to_float(r.get("zinc_mg_l")),
                        data_origin="public_verified",
                    )
                )
    return db_rows


def _ingest_cpcb_air() -> tuple[list[VerifiedAirRecord], dict]:
    aqi_zip = RAW_DIR / "cpcb_daily_station_aqi.csv.zip"
    daily_zip = RAW_DIR / "cpcb_daily_air_quality.csv.zip"
    if not daily_zip.exists():
        return [], {}

    # 1. Load daily 4 p.m. AQI lookup (station_id, date) -> (aqi, prominent)
    aqi_lookup: dict[tuple[str, str], tuple[float | None, str | None]] = {}
    if aqi_zip.exists():
        with zipfile.ZipFile(aqi_zip) as zf:
            with zf.open("cpcb-daily-station-aqi.csv") as fh:
                for r in csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8")):
                    if "tamil" not in (r.get("State") or "").lower():
                        continue
                    sid = r["Station ID"].strip()
                    d = r["Date"][:10]
                    aqi_val = _to_float(r.get("16:00:00"))
                    prom = (r.get("Prominent Parameters") or "").strip() or None
                    aqi_lookup[(sid, d)] = (aqi_val, prom)

    # 2. Extract TN rows from CPCB 24h pollutant concentration dataset (last 2 years
    #    for DB responsiveness + FULL TN CSV for ML & historical archive!)
    full_csv_path = PROCESSED_DIR / "tn_cpcb_air_daily_verified.csv"
    fieldnames = [
        "station_id",
        "station_name",
        "city",
        "district",
        "sampled_date",
        "pm25",
        "pm10",
        "no2",
        "so2",
        "co",
        "o3",
        "nh3",
        "cpcb_aqi",
        "prominent_params",
        "at_c",
        "rh_pct",
        "ws_ms",
        "bp_mmhg",
    ]
    total_tn = 0
    kept_db = 0
    min_d = "9999"
    max_d = ""
    stations = set()
    districts = set()
    db_rows: list[VerifiedAirRecord] = []

    with zipfile.ZipFile(daily_zip) as zf, full_csv_path.open("w", newline="", encoding="utf-8") as out_fh:
        writer = csv.DictWriter(out_fh, fieldnames=fieldnames)
        writer.writeheader()
        with zf.open("cpcb-daily-air-quality.csv") as fh:
            for r in csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8")):
                if "tamil" not in (r.get("State") or "").lower():
                    continue
                sid = (r.get("Station ID") or "").strip()
                d = (r.get("Timestamp") or "")[:10]
                if not sid or not d:
                    continue
                city = (r.get("City") or "").strip()
                dist = CITY_TO_DISTRICT.get(city.lower(), _norm_district(city))
                aqi_val, prom = aqi_lookup.get((sid, d), (None, None))

                pm25 = _to_float(r.get("PM2.5 (µg/m³)"))
                pm10 = _to_float(r.get("PM10 (µg/m³)"))
                no2 = _to_float(r.get("NO2 (µg/m³)"))
                so2 = _to_float(r.get("SO2 (µg/m³)"))
                co = _to_float(r.get("CO (mg/m³)"))
                o3 = _to_float(r.get("Ozone (µg/m³)"))
                nh3 = _to_float(r.get("NH3 (µg/m³)"))
                at_c = _to_float(r.get("AT (°C)"))
                rh_pct = _to_float(r.get("RH (%)"))
                ws_ms = _to_float(r.get("WS (m/s)"))
                bp_mmhg = _to_float(r.get("BP (mmHg)"))

                # Skip completely empty sensor days
                if all(v is None for v in (pm25, pm10, no2, so2, co, o3, aqi_val)):
                    continue

                row_dict = {
                    "station_id": sid,
                    "station_name": (r.get("Station Name") or sid).strip(),
                    "city": city,
                    "district": dist,
                    "sampled_date": d,
                    "pm25": pm25,
                    "pm10": pm10,
                    "no2": no2,
                    "so2": so2,
                    "co": co,
                    "o3": o3,
                    "nh3": nh3,
                    "cpcb_aqi": aqi_val,
                    "prominent_params": prom,
                    "at_c": at_c,
                    "rh_pct": rh_pct,
                    "ws_ms": ws_ms,
                    "bp_mmhg": bp_mmhg,
                }
                writer.writerow(row_dict)
                total_tn += 1
                stations.add(sid)
                districts.add(dist)
                if d < min_d:
                    min_d = d
                if d > max_d:
                    max_d = d

                # Keep 2024-01-01 onwards in SQLite for fast real-time queries & trends
                # (full 2009-2026 archive stays in processed CSV for ML training!)
                if d >= "2024-01-01":
                    db_rows.append(
                        VerifiedAirRecord(
                            id=f"cpcb-air-{sid}-{d}",
                            station_id=sid,
                            station_name=row_dict["station_name"],
                            city=city,
                            district=dist,
                            state="Tamil Nadu",
                            sampled_date=d,
                            pm25=pm25,
                            pm10=pm10,
                            no2=no2,
                            so2=so2,
                            co=co,
                            o3=o3,
                            nh3=nh3,
                            cpcb_aqi=aqi_val,
                            prominent_params=prom,
                            at_c=at_c,
                            rh_pct=rh_pct,
                            ws_ms=ws_ms,
                            bp_mmhg=bp_mmhg,
                            source_org="CPCB / TNPCB CAAQMS (Historical 24h Daily)",
                            data_origin="public_verified",
                        )
                    )
                    kept_db += 1

    meta = {
        "rawFiles": [daily_zip.name, aqi_zip.name],
        "processedFile": full_csv_path.name,
        "source": "Central Pollution Control Board (CPCB) & TNPCB CAAQMS Repository",
        "sourceUrl": "https://airquality.cpcb.gov.in/ccr/repository/data",
        "mirrorUrl": "https://github.com/Vonter/india-cpcb-aqi/releases/tag/dataset",
        "verifiedTamilNaduRowsCsv": total_tn,
        "importedToDatabaseFrom2024": kept_db,
        "stationsCovered": len(stations),
        "districtsCovered": len(districts),
        "dateRange": {"min": min_d, "max": max_d},
    }
    return db_rows, meta


def _ingest_slusi_soil() -> tuple[list[VerifiedSoilRecord], dict]:
    raw_csv = RAW_DIR / "tn_slusi_soil_health_raw.csv"
    if not raw_csv.exists():
        return [], {}

    out_csv = PROCESSED_DIR / "tn_soil_health_verified.csv"
    db_rows: list[VerifiedSoilRecord] = []
    out_rows: list[dict] = []
    districts = set()
    tehsils = set()
    cycles = set()

    with raw_csv.open("r", encoding="utf-8") as fh:
        for idx, r in enumerate(csv.DictReader(fh)):
            lat = _to_float(r.get("lat"))
            lon = _to_float(r.get("lon"))
            poly_dist = (
                find_district_polygon(lat, lon)
                if (lat is not None and lon is not None)
                else None
            )
            dist = _norm_district(poly_dist or r.get("district"))
            tehsil = (r.get("tehsil") or "").strip().title() or None
            block = (r.get("block") or "").strip().title() or None
            village = (r.get("village") or "").strip().title() or None
            cycle = (r.get("cycle") or "").strip() or None
            if cycle:
                cycles.add(cycle)
            raw_date = (r.get("date") or "").strip()[:10]
            # Derive cycle representative year-date if individual date is blank in SHC
            sampled_date = raw_date or (
                "2019-01-01" if cycle == "2017-19" else "2017-01-01" if cycle == "2015-17" else cycle
            )
            rec_id = f"slusi-{(r.get('id') or idx)}-{idx}"[:115]
            row = {
                "id": rec_id,
                "district": dist,
                "taluk": tehsil,
                "block": block,
                "village": village,
                "cycle": cycle,
                "sampled_date": sampled_date,
                "lat": round(lat, 6) if lat is not None else None,
                "lon": round(lon, 6) if lon is not None else None,
                "ph": _to_float(r.get("ph")),
                "ec_ds_m": _to_float(r.get("ec")),
                "oc_pct": _to_float(r.get("oc")),
                "nitrogen_kg_ha": _to_float(r.get("n")),
                "phosphorus_kg_ha": _to_float(r.get("p")),
                "potassium_kg_ha": _to_float(r.get("k")),
                "sulphur_mg_kg": _to_float(r.get("s")),
                "zinc_mg_kg": _to_float(r.get("zn")),
                "iron_mg_kg": _to_float(r.get("fe")),
                "copper_mg_kg": _to_float(r.get("cu")),
                "manganese_mg_kg": _to_float(r.get("mn")),
                "boron_mg_kg": _to_float(r.get("b")),
            }
            out_rows.append(row)
            districts.add(dist)
            if tehsil:
                tehsils.add(tehsil)
            db_rows.append(
                VerifiedSoilRecord(
                    id=rec_id,
                    state="Tamil Nadu",
                    district=dist,
                    taluk=tehsil,
                    block=block,
                    village=village,
                    lat=row["lat"],
                    lon=row["lon"],
                    sampled_date=sampled_date,
                    cycle=cycle,
                    ph=row["ph"],
                    ec_ds_m=row["ec_ds_m"],
                    oc_pct=row["oc_pct"],
                    nitrogen_kg_ha=row["nitrogen_kg_ha"],
                    phosphorus_kg_ha=row["phosphorus_kg_ha"],
                    potassium_kg_ha=row["potassium_kg_ha"],
                    sulphur_mg_kg=row["sulphur_mg_kg"],
                    zinc_mg_kg=row["zinc_mg_kg"],
                    iron_mg_kg=row["iron_mg_kg"],
                    copper_mg_kg=row["copper_mg_kg"],
                    manganese_mg_kg=row["manganese_mg_kg"],
                    boron_mg_kg=row["boron_mg_kg"],
                    data_origin="public_verified",
                )
            )

    if out_rows:
        with out_csv.open("w", newline="", encoding="utf-8") as fh:
            w = csv.DictWriter(fh, fieldnames=list(out_rows[0].keys()))
            w.writeheader()
            w.writerows(out_rows)

    meta = {
        "rawFile": raw_csv.name,
        "processedFile": out_csv.name,
        "source": "Soil & Land Use Survey of India (SLUSI) — Soil Health Card (Ministry of Agriculture)",
        "sourceUrl": "https://soilhealth.dac.gov.in/",
        "mirrorUrl": "https://data.bharatlas.com/agriculture/slusi-soil-health/SLUSI_SHC.0474b3f4.parquet",
        "verifiedTamilNaduRows": len(out_rows),
        "districtsCovered": len(districts),
        "tehsilsCovered": len(tehsils),
        "cycles": sorted(cycles),
    }
    return db_rows, meta


def run_all_ingestion() -> dict:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)

    cgwb_rows, cgwb_meta = _ingest_cgwb_2023()
    cwc_rows, cwc_meta = _ingest_cwc_river()
    existing_water_rows = _load_existing_water_csvs()
    air_rows, air_meta = _ingest_cpcb_air()
    soil_rows, soil_meta = _ingest_slusi_soil()

    all_water = existing_water_rows + cgwb_rows + cwc_rows
    dedup_water = list({r.id: r for r in all_water}.values())
    # Ensure every water record with valid coordinates is normalized to the 38 official TN districts
    for wr in dedup_water:
        if wr.lat is not None and wr.lon is not None:
            pdist = find_district_polygon(wr.lat, wr.lon)
            if pdist:
                wr.district = _norm_district(pdist)
            else:
                wr.district = _norm_district(wr.district)
        else:
            wr.district = _norm_district(wr.district)
    dedup_air = list({r.id: r for r in air_rows}.values())
    dedup_soil = list({r.id: r for r in soil_rows}.values())

    db = SessionLocal()
    try:
        db.query(VerifiedWaterRecord).delete()
        db.query(VerifiedSoilRecord).delete()
        db.query(VerifiedAirRecord).delete()
        db.commit()

        db.bulk_save_objects(dedup_water)
        db.commit()

        chunk = 5000
        for i in range(0, len(dedup_soil), chunk):
            db.bulk_save_objects(dedup_soil[i : i + chunk])
            db.commit()

        for i in range(0, len(dedup_air), chunk):
            db.bulk_save_objects(dedup_air[i : i + chunk])
            db.commit()
    finally:
        db.close()

    # Load previous manifest entries for NWDP GW and CPCB SW so provenance stays complete
    manifest_path = PROCESSED_DIR / "ingestion_manifest.json"
    existing_entries = []
    if manifest_path.exists():
        prev = json.loads(manifest_path.read_text(encoding="utf-8"))
        for ds in prev.get("datasets", []):
            if ds.get("processedFile") in (
                "tn_groundwater_verified.csv",
                "tn_cpcb_surface_water_verified.csv",
            ):
                existing_entries.append(ds)

    manifest = {
        "ingestedAt": datetime.now(timezone.utc).isoformat(),
        "databaseSummary": {
            "verifiedWaterRecords": len(dedup_water),
            "verifiedSoilRecords": len(dedup_soil),
            "verifiedAirRecords": len(dedup_air),
        },
        "datasets": [
            *existing_entries,
            cgwb_meta,
            cwc_meta,
            soil_meta,
            air_meta,
        ],
        "boundaries": {
            "districts": "TN_Districts.geojson (38 polygons)",
            "subdistricts": "TN_Subdistricts.geojson (216 polygons)",
            "source": "datta07/INDIAN-SHAPEFILES (Census/LGD baseline)",
        },
    }
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


if __name__ == "__main__":
    result = run_all_ingestion()
    print(json.dumps(result["databaseSummary"], indent=2))
    print("Datasets:", [d.get("processedFile") for d in result["datasets"]])
