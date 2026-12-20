from fastapi import APIRouter, HTTPException

from app.services.analysis import (
    get_map_points,
    get_standards_catalog,
    get_taluk_analysis,
    get_taluk_trends,
)
from app.services.gis import get_boundary_stats, get_simplified_boundaries

router = APIRouter(tags=["Pollution Analysis"])


@router.get("/standards", summary="Documented environmental reference standards")
async def list_standards() -> dict:
    return get_standards_catalog()


@router.get("/map/points", summary="Verified government monitoring station points")
async def map_points() -> dict:
    return get_map_points()


@router.get("/map/boundaries/stats", summary="Loaded Tamil Nadu polygon boundary metadata")
async def map_boundary_stats() -> dict:
    return get_boundary_stats()


@router.get("/map/boundaries/{level}", summary="Simplified Tamil Nadu District or Subdistrict GeoJSON")
async def map_boundaries(level: str) -> dict:
    if level not in ("districts", "subdistricts"):
        raise HTTPException(status_code=400, detail="level must be 'districts' or 'subdistricts'.")
    return get_simplified_boundaries(level)


@router.get("/analysis/taluk/{taluk_id}", summary="Complete Taluk environmental assessment")
async def taluk_overview(taluk_id: str) -> dict:
    result = get_taluk_analysis(taluk_id)
    if not result:
        raise HTTPException(status_code=404, detail=f"Taluk '{taluk_id}' not found.")
    return result


@router.get("/analysis/water/{taluk_id}", summary="Water pollution analysis for a Taluk")
async def taluk_water(taluk_id: str) -> dict:
    result = get_taluk_analysis(taluk_id)
    if not result:
        raise HTTPException(status_code=404, detail=f"Taluk '{taluk_id}' not found.")
    return {"location": result["location"], "water": result["water"]}


@router.get("/analysis/soil/{taluk_id}", summary="Soil pollution analysis for a Taluk")
async def taluk_soil(taluk_id: str) -> dict:
    result = get_taluk_analysis(taluk_id)
    if not result:
        raise HTTPException(status_code=404, detail=f"Taluk '{taluk_id}' not found.")
    return {"location": result["location"], "soil": result["soil"]}


@router.get("/analysis/air/{taluk_id}", summary="Air quality analysis (CPCB NAQI) for a Taluk")
async def taluk_air(taluk_id: str) -> dict:
    result = get_taluk_analysis(taluk_id)
    if not result:
        raise HTTPException(status_code=404, detail=f"Taluk '{taluk_id}' not found.")
    return {"location": result["location"], "air": result["air"]}


@router.get("/analysis/trends/{taluk_id}", summary="Historical trend records for a Taluk")
async def taluk_trends(taluk_id: str) -> dict:
    result = get_taluk_trends(taluk_id)
    if not result:
        raise HTTPException(status_code=404, detail=f"Taluk '{taluk_id}' not found.")
    return result


@router.get("/analysis/recommendations/{taluk_id}", summary="Pollutant-specific reduction recommendations")
async def taluk_recommendations(taluk_id: str) -> dict:
    result = get_taluk_analysis(taluk_id)
    if not result:
        raise HTTPException(status_code=404, detail=f"Taluk '{taluk_id}' not found.")
    return {
        "location": result["location"],
        "overallStatus": result["overallStatus"],
        "datasetOrigin": result["datasetOrigin"],
        "recommendations": result["recommendations"],
    }


@router.get("/reports/taluk/{taluk_id}", summary="Structured Taluk environmental report payload")
async def taluk_report(taluk_id: str) -> dict:
    result = get_taluk_analysis(taluk_id)
    if not result:
        raise HTTPException(status_code=404, detail=f"Taluk '{taluk_id}' not found.")
    return result
