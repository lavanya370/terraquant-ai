import { useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath, geoGraticule10 } from 'd3-geo';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { getRiskMeta } from '../../utils/formatters.js';

const MAP_WIDTH = 960;
const MAP_HEIGHT = 480;

export default function WorldPollutionMap({
  markers,
  selectedId,
  onSelectMarker,
  compact = false,
}) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(null);
  const [hovered, setHovered] = useState(null);

  const { countryPaths, graticulePath, projection } = useMemo(() => {
    const countriesGeo = feature(worldAtlas, worldAtlas.objects.countries);
    const proj = geoNaturalEarth1().fitExtent(
      [
        [14, 16],
        [MAP_WIDTH - 14, MAP_HEIGHT - 16],
      ],
      countriesGeo,
    );
    const pathGen = geoPath(proj);
    const paths = countriesGeo.features.map((f, idx) => ({
      id: f.id ?? `country-${idx}`,
      d: pathGen(f),
    }));
    const graticule = pathGen(geoGraticule10());
    return { countryPaths: paths, graticulePath: graticule, projection: proj };
  }, []);

  const handlePointerDown = (e) => {
    if (e.target.closest('[data-marker]')) return;
    setDragging({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    const maxShiftX = (MAP_WIDTH * (zoom - 1)) / 2;
    const maxShiftY = (MAP_HEIGHT * (zoom - 1)) / 2;
    const nx = Math.max(-maxShiftX, Math.min(maxShiftX, e.clientX - dragging.x));
    const ny = Math.max(-maxShiftY, Math.min(maxShiftY, e.clientY - dragging.y));
    setOffset({ x: nx, y: ny });
  };

  const handlePointerUp = () => setDragging(null);

  const adjustZoom = (delta) => {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(3.5, Number((prev + delta).toFixed(2))));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const resetView = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#A8B8BE]/15 bg-[#122029]">
      {/* Zoom Controls */}
      <div className="absolute right-3 top-3 z-10 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => adjustZoom(0.5)}
          aria-label="Zoom in map"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#A8B8BE]/25 bg-[#15232C]/92 text-[#E5EEF0] transition hover:border-[#62BBD0] hover:text-[#62BBD0]"
        >
          <ZoomIn className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(-0.5)}
          aria-label="Zoom out map"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#A8B8BE]/25 bg-[#15232C]/92 text-[#E5EEF0] transition hover:border-[#62BBD0] hover:text-[#62BBD0]"
        >
          <ZoomOut className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={resetView}
          aria-label="Reset map view"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#A8B8BE]/25 bg-[#15232C]/92 text-[#E5EEF0] transition hover:border-[#62BBD0] hover:text-[#62BBD0]"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Legend Overlay */}
      <div className="absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-[#A8B8BE]/20 bg-[#15232C]/92 px-3 py-1.5 text-[11px] font-medium text-[#E5EEF0] backdrop-blur">
        {[
          { label: 'Low', color: '#2D9C7D' },
          { label: 'Moderate', color: '#C9923B' },
          { label: 'High', color: '#C97A42' },
          { label: 'Critical', color: '#C45D5D' },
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

      {/* SVG World Map */}
      <div
        className={`relative ${compact ? 'aspect-[2.15/1]' : 'aspect-[2/1]'} w-full select-none ${dragging ? 'cursor-grabbing' : zoom > 1 ? 'cursor-grab' : 'cursor-default'}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          handlePointerUp();
          setHovered(null);
        }}
      >
        <svg
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className="h-full w-full"
          role="img"
          aria-label="Interactive global environmental pollution demonstration map"
        >
          <defs>
            <radialGradient id="oceanGraphite" cx="50%" cy="44%" r="65%">
              <stop offset="0%" stopColor="#182934" />
              <stop offset="100%" stopColor="#101a22" />
            </radialGradient>
          </defs>
          <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#oceanGraphite)" />

          <g
            transform={`translate(${MAP_WIDTH / 2 + offset.x}, ${MAP_HEIGHT / 2 + offset.y}) scale(${zoom}) translate(${-MAP_WIDTH / 2}, ${-MAP_HEIGHT / 2})`}
          >
            {graticulePath && (
              <path
                d={graticulePath}
                fill="none"
                stroke="rgba(98, 187, 208, 0.1)"
                strokeWidth="0.6"
              />
            )}

            <g>
              {countryPaths.map((c) => (
                <path
                  key={c.id}
                  d={c.d}
                  fill="#223740"
                  stroke="rgba(168, 184, 190, 0.28)"
                  strokeWidth={0.55 / zoom}
                />
              ))}
            </g>

            {markers.map((marker) => {
              const coords = projection([marker.lon, marker.lat]);
              if (!coords) return null;
              const [cx, cy] = coords;
              const risk = getRiskMeta(marker.riskLevel);
              const isSelected = marker.id === selectedId;
              const baseR = isSelected ? 8.5 : 6;

              return (
                <g
                  key={marker.id}
                  data-marker="true"
                  transform={`translate(${cx}, ${cy})`}
                  className="cursor-pointer"
                  onClick={() => onSelectMarker?.(marker)}
                  onMouseEnter={() => setHovered({ marker, cx, cy })}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered({ marker, cx, cy })}
                  onBlur={() => setHovered(null)}
                  tabIndex={0}
                  role="button"
                  aria-label={`${marker.name}, ${marker.medium}, ${marker.riskLevel} demonstration risk`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectMarker?.(marker);
                    }
                  }}
                >
                  <circle
                    r={(baseR + 7) / zoom}
                    fill={risk.color}
                    opacity={isSelected ? 0.34 : 0.2}
                  />
                  <circle
                    r={baseR / zoom}
                    fill={risk.color}
                    stroke={isSelected ? '#E5EEF0' : '#111B23'}
                    strokeWidth={(isSelected ? 2 : 1.5) / zoom}
                  />
                </g>
              );
            })}
          </g>
        </svg>

        {hovered && (
          <div
            className="pointer-events-none absolute z-20 hidden rounded-xl border border-[#A8B8BE]/25 bg-[#15232C]/96 px-3 py-2 text-xs shadow-xl backdrop-blur sm:block"
            style={{
              left: `${Math.min(Math.max((hovered.cx / MAP_WIDTH) * 100, 12), 76)}%`,
              top: `${Math.max((hovered.cy / MAP_HEIGHT) * 100 - 16, 4)}%`,
            }}
          >
            <p className="font-semibold text-[#E5EEF0]">{hovered.marker.name}</p>
            <p className="text-[11px] text-[#A8B8BE]">
              {hovered.marker.medium === 'water' ? 'Water' : 'Soil'} ·{' '}
              {hovered.marker.region}
            </p>
            <p className="mt-0.5 text-[11px] text-[#E8CA94]">
              Demo Score: {hovered.marker.demoScore}/100 ({hovered.marker.riskLevel})
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
