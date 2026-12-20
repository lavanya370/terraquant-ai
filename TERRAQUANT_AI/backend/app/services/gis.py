"""Authoritative Tamil Nadu District & Taluk (Subdistrict) polygon engine.

Loads:
- datasets/raw/TN_Districts.geojson (38 Tamil Nadu districts)
- datasets/raw/TN_Subdistricts.geojson (216 Tamil Nadu subdistricts / Taluks)

Provides:
- Exact ray-casting point-in-polygon lookup with bounding-box pre-filtering
  (zero nearest-city guessing).
- Lightweight simplified GeoJSON payloads for Leaflet boundary overlays.
"""

from __future__ import annotations

from functools import lru_cache
import json
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[3]
RAW_DIR = PROJECT_ROOT / "datasets" / "raw"
DISTRICTS_PATH = RAW_DIR / "TN_Districts.geojson"
SUBDISTRICTS_PATH = RAW_DIR / "TN_Subdistricts.geojson"


def _point_in_ring(lon: float, lat: float, ring: list[list[float]]) -> bool:
    inside = False
    n = len(ring)
    if n < 3:
        return False
    j = n - 1
    for i in range(n):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if ((yi > lat) != (yj > lat)) and (
            lon < (xj - xi) * (lat - yi) / ((yj - yi) or 1e-12) + xi
        ):
            inside = not inside
        j = i
    return inside


def _point_in_polygon(lon: float, lat: float, coords: list) -> bool:
    if not coords:
        return False
    # Outer ring
    if not _point_in_ring(lon, lat, coords[0]):
        return False
    # Exclude holes
    for hole in coords[1:]:
        if _point_in_ring(lon, lat, hole):
            return False
    return True


def _geometry_bbox(geom: dict[str, Any]) -> tuple[float, float, float, float] | None:
    gtype = geom.get("type")
    coords = geom.get("coordinates")
    if not coords:
        return None

    minx = miny = float("inf")
    maxx = maxy = float("-inf")

    def _visit_ring(ring: list):
        nonlocal minx, miny, maxx, maxy
        for pt in ring:
            x, y = pt[0], pt[1]
            if x < minx:
                minx = x
            if x > maxx:
                maxx = x
            if y < miny:
                miny = y
            if y > maxy:
                maxy = y

    if gtype == "Polygon":
        _visit_ring(coords[0])
    elif gtype == "MultiPolygon":
        for poly in coords:
            if poly:
                _visit_ring(poly[0])
    else:
        return None
    return (minx, miny, maxx, maxy)


def _point_in_geometry(lon: float, lat: float, geom: dict[str, Any]) -> bool:
    gtype = geom.get("type")
    coords = geom.get("coordinates")
    if gtype == "Polygon":
        return _point_in_polygon(lon, lat, coords)
    if gtype == "MultiPolygon":
        return any(_point_in_polygon(lon, lat, poly) for poly in coords)
    return False


def _index_features(path: Path, level: str) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    fc = json.loads(path.read_text(encoding="utf-8"))
    indexed: list[dict[str, Any]] = []
    for feat in fc.get("features", []):
        geom = feat.get("geometry")
        props = feat.get("properties") or {}
        if not geom:
            continue
        bbox = _geometry_bbox(geom)
        if not bbox:
            continue
        if level == "district":
            meta = {
                "district": str(props.get("dtname") or props.get("dist") or "").strip(),
                "state": str(props.get("stname") or "Tamil Nadu").strip().title(),
                "distLgd": props.get("dist_lgd"),
                "dtcode11": props.get("dtcode11"),
            }
        else:
            meta = {
                "taluk": str(props.get("sdtname") or "").strip(),
                "district": str(props.get("dtname") or "").strip(),
                "state": "Tamil Nadu",
                "subdtLgd": props.get("Subdt_LGD"),
                "distLgd": props.get("Dist_LGD"),
                "sdtcode11": props.get("sdtcode11"),
            }
        indexed.append({"bbox": bbox, "geom": geom, "meta": meta})
    return indexed


@lru_cache(maxsize=1)
def _district_index() -> list[dict[str, Any]]:
    return _index_features(DISTRICTS_PATH, "district")


@lru_cache(maxsize=1)
def _subdistrict_index() -> list[dict[str, Any]]:
    return _index_features(SUBDISTRICTS_PATH, "subdistrict")


def find_district_polygon(lat: float, lon: float) -> str | None:
    """Fast point-in-polygon check against the 38 TN district polygons."""
    for item in _district_index():
        minx, miny, maxx, maxy = item["bbox"]
        if minx <= lon <= maxx and miny <= lat <= maxy:
            if _point_in_geometry(lon, lat, item["geom"]):
                return item["meta"].get("district")
    return None


def find_admin_boundary(lat: float, lon: float) -> dict[str, Any]:
    """Resolve (lat, lon) strictly by polygon containment against TN boundaries."""
    # Check Taluk / subdistrict polygon first (authoritative Census/LGD layer)
    for item in _subdistrict_index():
        minx, miny, maxx, maxy = item["bbox"]
        if minx <= lon <= maxx and miny <= lat <= maxy:
            if _point_in_geometry(lon, lat, item["geom"]):
                return {
                    "matched": True,
                    "talukMatched": True,
                    "districtMatched": True,
                    "matchMethod": "polygon_point_in_polygon_subdistrict",
                    "source": "Tamil Nadu Subdistrict Boundaries (TN_Subdistricts.geojson, 216 polygons)",
                    **item["meta"],
                }

    # Check District polygon fallback (never guess Taluk!)
    for item in _district_index():
        minx, miny, maxx, maxy = item["bbox"]
        if minx <= lon <= maxx and miny <= lat <= maxy:
            if _point_in_geometry(lon, lat, item["geom"]):
                return {
                    "matched": True,
                    "talukMatched": False,
                    "districtMatched": True,
                    "matchMethod": "polygon_point_in_polygon_district_only",
                    "source": "Tamil Nadu District Boundaries (TN_Districts.geojson, 38 polygons)",
                    "taluk": None,
                    **item["meta"],
                }

    return {
        "matched": False,
        "talukMatched": False,
        "districtMatched": False,
        "matchMethod": "outside_tamil_nadu_polygons",
        "source": "Tamil Nadu District & Subdistrict Polygons",
        "taluk": None,
        "district": None,
        "state": None,
    }


def _simplify_ring(ring: list, stride: int) -> list:
    if len(ring) <= 12 or stride <= 1:
        return [[round(p[0], 4), round(p[1], 4)] for p in ring]
    pts = [[round(ring[i][0], 4), round(ring[i][1], 4)] for i in range(0, len(ring), stride)]
    end = [round(ring[-1][0], 4), round(ring[-1][1], 4)]
    if pts[-1] != end:
        pts.append(end)
    return pts if len(pts) >= 4 else [[round(p[0], 4), round(p[1], 4)] for p in ring]


@lru_cache(maxsize=2)
def get_simplified_boundaries(level: str = "districts") -> dict[str, Any]:
    """Return lightweight GeoJSON boundaries for Leaflet rendering."""
    if level == "subdistricts":
        path = SUBDISTRICTS_PATH
        stride = 8
        keep = ("sdtname", "dtname", "Subdt_LGD", "Dist_LGD")
    else:
        path = DISTRICTS_PATH
        stride = 10
        keep = ("dtname", "dist_lgd", "dtcode11")

    if not path.exists():
        return {"type": "FeatureCollection", "features": []}

    fc = json.loads(path.read_text(encoding="utf-8"))
    out_features = []
    for feat in fc.get("features", []):
        geom = feat.get("geometry") or {}
        gtype = geom.get("type")
        coords = geom.get("coordinates") or []
        if gtype == "Polygon":
            simp_coords = [_simplify_ring(r, stride) for r in coords]
        elif gtype == "MultiPolygon":
            simp_coords = [[_simplify_ring(r, stride) for r in poly] for poly in coords]
        else:
            continue
        props = feat.get("properties") or {}
        out_features.append(
            {
                "type": "Feature",
                "properties": {k: props.get(k) for k in keep if k in props},
                "geometry": {"type": gtype, "coordinates": simp_coords},
            }
        )
    return {
        "type": "FeatureCollection",
        "level": level,
        "count": len(out_features),
        "features": out_features,
    }


def get_boundary_stats() -> dict[str, Any]:
    return {
        "districtsLoaded": len(_district_index()),
        "subdistrictsLoaded": len(_subdistrict_index()),
        "districtSourceFile": DISTRICTS_PATH.name if DISTRICTS_PATH.exists() else None,
        "subdistrictSourceFile": SUBDISTRICTS_PATH.name if SUBDISTRICTS_PATH.exists() else None,
        "note": (
            "Authoritative polygon boundary files loaded for point-in-polygon "
            "resolution. Note: TN_Subdistricts.geojson reflects the 216-subdistrict "
            "baseline (some post-2011 bifurcated Taluks may match parent polygon names)."
        ),
    }
