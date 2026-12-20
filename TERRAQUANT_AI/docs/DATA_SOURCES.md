# TERRAQUANT AI — Data Sources, Standards & Boundary Architecture

## 1. Current Phase Scope
- Initial geographic focus: **Tamil Nadu, India** (all 38 districts indexed with major reference Taluk centroids).
- Architecture is extensible (`Country → State → District → Taluk`) for future states and countries.
- Current observation file (`datasets/sample/tn_sample_observations.json`) contains **synthetic sample/testing records ONLY** — never presented as verified real-world observations.

## 2. Storage Separation
- `datasets/raw/` — Unmodified downloads from official public agencies or accredited lab reports (currently empty; awaiting ingestion).
- `datasets/processed/` — Cleaned, unit-standardized CSV/Parquet tables prepared for backend/ML ingestion.
- `datasets/sample/` — Clearly labelled synthetic testing data (`tn_sample_observations.json`).

## 3. Documented Reference Standards Implemented
- **Water Quality**: **BIS IS 10500:2012** (Indian Drinking Water Specification)
  - pH: `6.5–8.5` (no relaxation)
  - TDS: `500 mg/L` acceptable / `2,000 mg/L` permissible (absence of alternate source)
  - Lead (Pb): `0.01 mg/L` (no relaxation)
  - Arsenic (As): `0.01 mg/L` acceptable / `0.05 mg/L` permissible
  - Cadmium (Cd): `0.003 mg/L` (no relaxation)
  - Mercury (Hg): `0.001 mg/L` (no relaxation)
  - Chromium (Total Cr): `0.05 mg/L` (no relaxation)
- **Soil Quality**: **CCME Soil Quality Guidelines (Agricultural Land Use, dry weight)**
  - Separate soil-specific standards (water standards are **never** applied to soil).
  - Pb: `70 mg/kg`, As: `12 mg/kg`, Cd: `1.4 mg/kg`, Inorganic Hg: `6.6 mg/kg`, Total Cr: `64 mg/kg`.
- **Air Quality**: **CPCB National Air Quality Index (NAQI, India)**
  - Linear interpolation sub-indices for PM2.5, PM10, NO2, SO2 (24-hr avg) and CO, O3 (8-hr avg).
  - Composite AQI = **worst (maximum) sub-index**; requires `≥ 3` pollutants including PM2.5 or PM10, otherwise reported as `Insufficient Data`.

## 4. Recommended Official Public Data Sources (Pending Ingestion)
1. **CGWB Groundwater Quality**: National Water Data Portal (`nwic.gov.in`) / India-WRIS manual groundwater chemistry exports.
2. **CPCB Surface Water & Air Quality**: CPCB CAAQMS Portal (`app.cpcbccr.com`), OpenAQ API, and XKDR India Air Quality Database.
3. **Soil Quality**: Tamil Nadu Department of Agriculture Soil Health Card records and accredited laboratory CSV uploads.
4. **Verified Tamil Nadu District & Taluk Boundaries (GeoJSON)**: Survey of India / LGD / Data{Meet} / India Geodata / OpenStreetMap extracts.

## 5. Database & ML Roadmap
- Planned relational/GIS storage: **PostgreSQL + PostGIS** (`ST_Contains` point-in-polygon Taluk lookup replacing current centroid fallback).
- Planned ML algorithms: **Random Forest** and **XGBoost** stored in `models/` after training and validation on real datasets. No accuracy claims are made before evaluation completes.
