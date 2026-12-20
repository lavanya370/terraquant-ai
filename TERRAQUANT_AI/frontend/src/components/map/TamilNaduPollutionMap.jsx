import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { getRiskMeta } from '../../utils/formatters.js';

/**
 * Interactive Leaflet GIS Pollution Map for Tamil Nadu.
 *
 * Renders:
 * - Real Tamil Nadu District (38) and Subdistrict/Taluk (216) GeoJSON polygon outlines.
 * - Individual verified government monitoring station points (never artificially
 *   shading entire Taluks from sparse station coverage).
 */
export default function TamilNaduPollutionMap({
  points = [],
  layers = { water: true, soil: true, air: true },
  selectedTaluk = null,
  districtBoundaries = null,
  subdistrictBoundaries = null,
  showDistricts = true,
  showSubdistricts = false,
  onSelectPoint,
  height = 460,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const distLayerRef = useRef(null);
  const subdistLayerRef = useRef(null);
  const focusLayerRef = useRef(null);
  const markerLayerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [11.1271, 78.6569],
      zoom: 7,
      minZoom: 6,
      maxZoom: 16,
      scrollWheelZoom: true,
    });

    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 19,
      },
    ).addTo(map);

    distLayerRef.current = L.layerGroup().addTo(map);
    subdistLayerRef.current = L.layerGroup().addTo(map);
    focusLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Real District Polygon Outlines
  useEffect(() => {
    const group = distLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showDistricts || !districtBoundaries?.features?.length) return;

    L.geoJSON(districtBoundaries, {
      style: {
        color: '#62BBD0',
        weight: 1.1,
        opacity: 0.48,
        fillOpacity: 0.02,
      },
      onEachFeature: (feature, layer) => {
        const name = feature.properties?.dtname || 'District';
        layer.bindTooltip(`${name} District`, { sticky: true, direction: 'top' });
      },
    }).addTo(group);
  }, [districtBoundaries, showDistricts]);

  // Real Subdistrict / Taluk Polygon Outlines
  useEffect(() => {
    const group = subdistLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showSubdistricts || !subdistrictBoundaries?.features?.length) return;

    L.geoJSON(subdistrictBoundaries, {
      style: {
        color: '#159F91',
        weight: 0.85,
        opacity: 0.42,
        dashArray: '3 3',
        fillOpacity: 0.0,
      },
      onEachFeature: (feature, layer) => {
        const name = feature.properties?.sdtname || 'Taluk';
        const dist = feature.properties?.dtname || '';
        layer.bindTooltip(`${name} (${dist})`, { sticky: true, direction: 'top' });
      },
    }).addTo(group);
  }, [subdistrictBoundaries, showSubdistricts]);

  // Selected Taluk focus ring
  useEffect(() => {
    const map = mapRef.current;
    const focusLayer = focusLayerRef.current;
    if (!map || !focusLayer) return;

    focusLayer.clearLayers();
    if (selectedTaluk?.lat && selectedTaluk?.lon) {
      L.circle([selectedTaluk.lat, selectedTaluk.lon], {
        radius: 9000,
        color: '#62BBD0',
        weight: 1.8,
        dashArray: '5 5',
        fillColor: '#159F91',
        fillOpacity: 0.12,
      })
        .bindTooltip(
          `${selectedTaluk.taluk} Taluk (${selectedTaluk.district})`,
          { direction: 'top' },
        )
        .addTo(focusLayer);

      map.setView([selectedTaluk.lat, selectedTaluk.lon], Math.max(map.getZoom(), 9), {
        animate: true,
        duration: 0.4,
      });
    }
  }, [selectedTaluk?.id, selectedTaluk?.lat, selectedTaluk?.lon, selectedTaluk?.taluk, selectedTaluk?.district]);

  // Verified monitoring station markers
  useEffect(() => {
    const layerGroup = markerLayerRef.current;
    if (!layerGroup) return;
    layerGroup.clearLayers();

    points.forEach((pt) => {
      if (!layers[pt.medium]) return;
      const risk = getRiskMeta(pt.status);
      const isSelectedDistrict =
        selectedTaluk?.district &&
        pt.district?.toLowerCase() === selectedTaluk.district.toLowerCase();

      const borderCol =
        pt.sourceKey === 'cgwb_2023'
          ? '#8ED6CE'
          : pt.sourceKey === 'cwc_river'
            ? '#FACC15'
            : pt.sourceKey === 'cpcb_sw'
              ? '#E5EEF0'
              : '#62BBD0';

      const marker = L.circleMarker([pt.lat, pt.lon], {
        radius: isSelectedDistrict ? 6.5 : 4.5,
        fillColor: risk.color,
        color: borderCol,
        weight: isSelectedDistrict ? 1.8 : 1,
        opacity: 0.95,
        fillOpacity: 0.88,
      });

      const originLabel =
        pt.datasetOrigin === 'public_verified'
          ? 'VERIFIED GOVT DATA'
          : 'SAMPLE / TESTING';

      const summaryEntries = Object.entries(pt.summary || {})
        .slice(0, 5)
        .map(([k, v]) => `${k}: <strong>${v}</strong>`)
        .join(' · ');

      marker.bindPopup(
        `<div style="font-family:Inter,sans-serif;color:#111B23;min-width:225px;line-height:1.45;">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#0F766E;">${originLabel} · ${(pt.sourceKey || pt.medium).toUpperCase()}</div>
          <div style="font-size:13px;font-weight:700;margin-top:2px;">${pt.stationName}</div>
          <div style="font-size:11px;color:#475569;">${pt.taluk ? pt.taluk + ', ' : ''}${pt.district || ''}</div>
          <div style="margin:6px 0;padding:5px 7px;background:#F1F5F9;border-radius:6px;font-size:11px;">
            <strong>Status:</strong> ${pt.status}<br/>
            ${summaryEntries || 'See details panel'}
          </div>
          <div style="font-size:10px;color:#64748B;">
            Date: ${pt.sampledDate || 'N/A'}<br/>
            ${pt.source || ''}
          </div>
        </div>`,
      );

      marker.on('click', () => {
        onSelectPoint?.(pt);
      });

      marker.addTo(layerGroup);
    });
  }, [points, layers, selectedTaluk?.district, onSelectPoint]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#A8B8BE]/18 bg-[#122029]">
      <div
        ref={containerRef}
        style={{ height, width: '100%', backgroundColor: '#122029' }}
        aria-label="Interactive Tamil Nadu Leaflet GIS Pollution Map"
      />

      <div className="pointer-events-auto absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-[#A8B8BE]/22 bg-[#15232C]/94 px-3 py-2 text-[11px] font-medium text-[#E5EEF0] backdrop-blur">
        {[
          { label: 'Low', color: '#2D9C7D' },
          { label: 'Moderate', color: '#C9923B' },
          { label: 'High', color: '#C97A42' },
          { label: 'Critical', color: '#C45D5D' },
          { label: 'Insufficient Data', color: '#6C808A' },
        ].map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            />
            {item.label}
          </span>
        ))}
      </div>

      <div className="pointer-events-none absolute right-3 top-3 z-[400] hidden rounded-xl border border-[#A8B8BE]/22 bg-[#15232C]/92 px-3 py-1.5 text-[10px] text-[#A8B8BE] backdrop-blur sm:block">
        Source ring: <span className="text-[#8ED6CE]">CGWB 2023</span> ·{' '}
        <span className="text-[#62BBD0]">NWDP GW</span> ·{' '}
        <span className="text-[#FACC15]">CWC River</span> ·{' '}
        <span className="text-[#E5EEF0]">CPCB SW</span>
      </div>
    </div>
  );
}
