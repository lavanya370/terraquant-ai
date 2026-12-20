from fastapi import APIRouter, HTTPException, Query

from app.services.analysis import (
    flatten_taluks,
    get_locations_catalog,
    resolve_coordinates_to_taluk,
)

router = APIRouter(prefix="/locations", tags=["Locations (Tamil Nadu)"])


@router.get("/states", summary="List supported states")
async def list_states() -> dict:
    catalog = get_locations_catalog()
    return {
        "country": catalog.get("country"),
        "scope": catalog.get("scope"),
        "boundaryNote": catalog.get("boundaryNote"),
        "states": [
            {
                "code": s["code"],
                "name": s["name"],
                "districtCount": len(s.get("districts", [])),
            }
            for s in catalog.get("states", [])
        ],
    }


@router.get("/districts", summary="List districts for a state")
async def list_districts(state_code: str = Query(default="TN")) -> dict:
    catalog = get_locations_catalog()
    for state in catalog.get("states", []):
        if state["code"].lower() == state_code.lower():
            return {
                "stateCode": state["code"],
                "state": state["name"],
                "districts": [
                    {
                        "code": d["code"],
                        "name": d["name"],
                        "talukCount": len(d.get("taluks", [])),
                    }
                    for d in state.get("districts", [])
                ],
            }
    raise HTTPException(status_code=404, detail=f"State '{state_code}' not found.")


@router.get("/taluks", summary="List Taluks for a district (or all indexed Tamil Nadu Taluks)")
async def list_taluks(district_code: str | None = Query(default=None)) -> dict:
    taluks = flatten_taluks()
    if district_code:
        taluks = [t for t in taluks if t["districtCode"].lower() == district_code.lower()]
    return {"count": len(taluks), "taluks": taluks}


@router.get("/search", summary="Search Taluks or Districts by name")
async def search_taluks(q: str = Query(default="", min_length=0)) -> dict:
    term = q.strip().lower()
    taluks = flatten_taluks()
    if term:
        taluks = [
            t
            for t in taluks
            if term in t["taluk"].lower() or term in t["district"].lower()
        ]
    return {"query": q, "count": len(taluks), "results": taluks[:25]}


@router.get("/resolve", summary="Resolve lat/lon coordinates to nearest Tamil Nadu Taluk reference")
async def resolve_location(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
) -> dict:
    return resolve_coordinates_to_taluk(lat, lon)
