"""Normalized SQLAlchemy ORM schema for TERRAQUANT AI.

Covers locations, Taluk metadata, sampling stations, water/soil/air
measurements, historical analysis records, recommendations, and reports.
"""

from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Location(Base):
    __tablename__ = "locations"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    country: Mapped[str] = mapped_column(String(80), default="India", index=True)
    state_code: Mapped[str] = mapped_column(String(16), index=True)
    state: Mapped[str] = mapped_column(String(80), index=True)
    district_code: Mapped[str] = mapped_column(String(24), index=True)
    district: Mapped[str] = mapped_column(String(100), index=True)
    taluk: Mapped[str] = mapped_column(String(120), index=True)
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)
    boundary_status: Mapped[str] = mapped_column(
        String(48), default="centroid_reference_only"
    )

    stations: Mapped[list["SamplingStation"]] = relationship(back_populates="location")


class SamplingStation(Base):
    __tablename__ = "sampling_stations"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    location_id: Mapped[str] = mapped_column(ForeignKey("locations.id"), index=True)
    medium: Mapped[str] = mapped_column(String(16), index=True)  # water | soil | air
    station_name: Mapped[str] = mapped_column(String(200))
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)
    source: Mapped[str] = mapped_column(String(200))
    data_origin: Mapped[str] = mapped_column(
        String(32), default="sample_testing", index=True
    )  # public_verified | lab_report | sample_testing

    location: Mapped[Location] = relationship(back_populates="stations")


class WaterMeasurement(Base):
    __tablename__ = "water_measurements"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    location_id: Mapped[str] = mapped_column(ForeignKey("locations.id"), index=True)
    station_id: Mapped[str] = mapped_column(ForeignKey("sampling_stations.id"), index=True)
    sampled_date: Mapped[str] = mapped_column(String(32), index=True)
    ph: Mapped[float | None] = mapped_column(Float, nullable=True)
    tds: Mapped[float | None] = mapped_column(Float, nullable=True)
    lead: Mapped[float | None] = mapped_column(Float, nullable=True)
    arsenic: Mapped[float | None] = mapped_column(Float, nullable=True)
    cadmium: Mapped[float | None] = mapped_column(Float, nullable=True)
    mercury: Mapped[float | None] = mapped_column(Float, nullable=True)
    chromium: Mapped[float | None] = mapped_column(Float, nullable=True)
    units_note: Mapped[str] = mapped_column(
        String(120), default="TDS & heavy metals in mg/L; pH unitless"
    )
    source: Mapped[str] = mapped_column(String(200))
    data_origin: Mapped[str] = mapped_column(
        String(32), default="sample_testing", index=True
    )


class SoilMeasurement(Base):
    __tablename__ = "soil_measurements"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    location_id: Mapped[str] = mapped_column(ForeignKey("locations.id"), index=True)
    station_id: Mapped[str] = mapped_column(ForeignKey("sampling_stations.id"), index=True)
    sampled_date: Mapped[str] = mapped_column(String(32), index=True)
    ph: Mapped[float | None] = mapped_column(Float, nullable=True)
    lead: Mapped[float | None] = mapped_column(Float, nullable=True)
    arsenic: Mapped[float | None] = mapped_column(Float, nullable=True)
    cadmium: Mapped[float | None] = mapped_column(Float, nullable=True)
    mercury: Mapped[float | None] = mapped_column(Float, nullable=True)
    chromium: Mapped[float | None] = mapped_column(Float, nullable=True)
    units_note: Mapped[str] = mapped_column(
        String(120), default="Heavy metals in mg/kg dry weight; pH unitless"
    )
    source: Mapped[str] = mapped_column(String(200))
    data_origin: Mapped[str] = mapped_column(
        String(32), default="sample_testing", index=True
    )


class AirMeasurement(Base):
    __tablename__ = "air_measurements"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    location_id: Mapped[str] = mapped_column(ForeignKey("locations.id"), index=True)
    station_id: Mapped[str] = mapped_column(ForeignKey("sampling_stations.id"), index=True)
    sampled_date: Mapped[str] = mapped_column(String(32), index=True)
    pm25: Mapped[float | None] = mapped_column(Float, nullable=True)
    pm10: Mapped[float | None] = mapped_column(Float, nullable=True)
    no2: Mapped[float | None] = mapped_column(Float, nullable=True)
    so2: Mapped[float | None] = mapped_column(Float, nullable=True)
    co: Mapped[float | None] = mapped_column(Float, nullable=True)
    o3: Mapped[float | None] = mapped_column(Float, nullable=True)
    aqi: Mapped[int | None] = mapped_column(Integer, nullable=True)
    cpcb_category: Mapped[str | None] = mapped_column(String(40), nullable=True)
    units_note: Mapped[str] = mapped_column(
        String(140), default="PM2.5/PM10/NO2/SO2/O3 in µg/m³; CO in mg/m³"
    )
    source: Mapped[str] = mapped_column(String(200))
    data_origin: Mapped[str] = mapped_column(
        String(32), default="sample_testing", index=True
    )


class AnalysisRecord(Base):
    __tablename__ = "analysis_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    location_id: Mapped[str] = mapped_column(ForeignKey("locations.id"), index=True)
    medium: Mapped[str] = mapped_column(String(24), index=True)
    status: Mapped[str] = mapped_column(String(32))
    data_origin: Mapped[str] = mapped_column(String(32))
    summary_json: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class RecommendationRecord(Base):
    __tablename__ = "recommendations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    location_id: Mapped[str] = mapped_column(ForeignKey("locations.id"), index=True)
    medium: Mapped[str] = mapped_column(String(16), index=True)
    parameter: Mapped[str] = mapped_column(String(80))
    severity: Mapped[str] = mapped_column(String(24))
    issue: Mapped[str] = mapped_column(Text)
    why_needed: Mapped[str] = mapped_column(Text)
    action: Mapped[str] = mapped_column(Text)
    who_should_act: Mapped[str] = mapped_column(Text)
    expected_benefit: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class GeneratedReport(Base):
    __tablename__ = "generated_reports"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    location_id: Mapped[str] = mapped_column(ForeignKey("locations.id"), index=True)
    state: Mapped[str] = mapped_column(String(80))
    district: Mapped[str] = mapped_column(String(100))
    taluk: Mapped[str] = mapped_column(String(120))
    overall_status: Mapped[str] = mapped_column(String(32))
    data_origin: Mapped[str] = mapped_column(String(32))
    water_status: Mapped[str] = mapped_column(String(32))
    soil_status: Mapped[str] = mapped_column(String(32))
    air_status: Mapped[str] = mapped_column(String(32))
    file_path: Mapped[str | None] = mapped_column(String(255), nullable=True)
    payload_json: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class VerifiedWaterRecord(Base):
    """Real government water quality records (public_verified only).

    Strictly isolated from sample_testing tables.
    """

    __tablename__ = "verified_water_records"

    id: Mapped[str] = mapped_column(String(120), primary_key=True)
    source_key: Mapped[str] = mapped_column(String(48), index=True)  # nwdp_gw | cgwb_2023 | cpcb_sw | cwc_river
    source_org: Mapped[str] = mapped_column(String(200))
    station_name: Mapped[str] = mapped_column(String(220))
    state: Mapped[str] = mapped_column(String(80), default="Tamil Nadu", index=True)
    district: Mapped[str] = mapped_column(String(120), index=True)
    taluk: Mapped[str | None] = mapped_column(String(120), nullable=True, index=True)
    river_or_body: Mapped[str | None] = mapped_column(String(160), nullable=True)
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)
    sampled_date: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    sample_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    ph: Mapped[float | None] = mapped_column(Float, nullable=True)
    tds_mg_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    ec_us_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    nitrate_mg_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    fluoride_mg_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    chloride_mg_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    sulphate_mg_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    total_hardness_mg_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    do_mg_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    bod_mg_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    uranium_ppb: Mapped[float | None] = mapped_column(Float, nullable=True)
    cadmium_mg_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    chromium_mg_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    iron_mg_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    zinc_mg_l: Mapped[float | None] = mapped_column(Float, nullable=True)
    data_origin: Mapped[str] = mapped_column(String(32), default="public_verified", index=True)


class VerifiedSoilRecord(Base):
    """Real SLUSI / Soil Health Card Tamil Nadu soil testing records (public_verified only)."""

    __tablename__ = "verified_soil_records"

    id: Mapped[str] = mapped_column(String(120), primary_key=True)
    source_org: Mapped[str] = mapped_column(
        String(220),
        default="Soil & Land Use Survey of India (SLUSI) — Soil Health Card",
    )
    state: Mapped[str] = mapped_column(String(80), default="Tamil Nadu", index=True)
    district: Mapped[str] = mapped_column(String(120), index=True)
    taluk: Mapped[str | None] = mapped_column(String(120), nullable=True, index=True)
    block: Mapped[str | None] = mapped_column(String(120), nullable=True)
    village: Mapped[str | None] = mapped_column(String(160), nullable=True)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lon: Mapped[float | None] = mapped_column(Float, nullable=True)
    sampled_date: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    cycle: Mapped[str | None] = mapped_column(String(48), nullable=True)
    ph: Mapped[float | None] = mapped_column(Float, nullable=True)
    ec_ds_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    oc_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    nitrogen_kg_ha: Mapped[float | None] = mapped_column(Float, nullable=True)
    phosphorus_kg_ha: Mapped[float | None] = mapped_column(Float, nullable=True)
    potassium_kg_ha: Mapped[float | None] = mapped_column(Float, nullable=True)
    sulphur_mg_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    zinc_mg_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    iron_mg_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    copper_mg_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    manganese_mg_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    boron_mg_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    data_origin: Mapped[str] = mapped_column(String(32), default="public_verified", index=True)


class VerifiedAirRecord(Base):
    """Real CPCB/TNPCB daily ambient air quality measurements (public_verified only)."""

    __tablename__ = "verified_air_records"

    id: Mapped[str] = mapped_column(String(120), primary_key=True)
    station_id: Mapped[str] = mapped_column(String(48), index=True)
    station_name: Mapped[str] = mapped_column(String(240))
    city: Mapped[str] = mapped_column(String(100), index=True)
    district: Mapped[str] = mapped_column(String(120), index=True)
    state: Mapped[str] = mapped_column(String(80), default="Tamil Nadu", index=True)
    sampled_date: Mapped[str] = mapped_column(String(16), index=True)
    pm25: Mapped[float | None] = mapped_column(Float, nullable=True)
    pm10: Mapped[float | None] = mapped_column(Float, nullable=True)
    no2: Mapped[float | None] = mapped_column(Float, nullable=True)
    so2: Mapped[float | None] = mapped_column(Float, nullable=True)
    co: Mapped[float | None] = mapped_column(Float, nullable=True)
    o3: Mapped[float | None] = mapped_column(Float, nullable=True)
    nh3: Mapped[float | None] = mapped_column(Float, nullable=True)
    cpcb_aqi: Mapped[float | None] = mapped_column(Float, nullable=True)
    prominent_params: Mapped[str | None] = mapped_column(String(120), nullable=True)
    at_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    rh_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    ws_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    bp_mmhg: Mapped[float | None] = mapped_column(Float, nullable=True)
    source_org: Mapped[str] = mapped_column(String(200), default="CPCB / TNPCB CAAQMS")
    data_origin: Mapped[str] = mapped_column(String(32), default="public_verified", index=True)


class UserAccount(Base):
    """Registered email/password user accounts with PBKDF2-HMAC-SHA256 hashes."""

    __tablename__ = "user_accounts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(256))
    provider: Mapped[str] = mapped_column(String(32), default="email")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
