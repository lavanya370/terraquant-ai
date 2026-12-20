import { useEffect, useMemo, useState } from 'react';
import { Globe2, MapPin } from 'lucide-react';
import LocationSelector from '../components/LocationSelector.jsx';
import TamilNaduPollutionMap from '../components/map/TamilNaduPollutionMap.jsx';
import {
  Badge,
  Card,
  PageHeader,
  RiskBadge,
} from '../components/ui/index.jsx';
import { useLocationContext } from '../hooks/useLocation.jsx';
import { fetchBoundaryGeoJson, fetchMapPoints } from '../services/api.js';

export default function GlobalMapPage() {
  const { selectedTaluk } = useLocationContext();
  const [data, setData] = useState({ points: [], aggregationPolicy: '' });
  const [districtBoundaries, setDistrictBoundaries] = useState(null);
  const [subdistrictBoundaries, setSubdistrictBoundaries] = useState(null);
  const [showDistricts, setShowDistricts] = useState(true);
  const [showSubdistricts, setShowSubdistricts] = useState(false);
  const [sourceFilter, setSourceFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [selectedPoint, setSelectedPoint] = useState(null);

  useEffect(() => {
    fetchMapPoints()
      .then((res) => {
        setData(res);
        if (res.points?.length) setSelectedPoint(res.points[0]);
      })
      .catch(() => {});

    fetchBoundaryGeoJson('districts')
      .then(setDistrictBoundaries)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (showSubdistricts && !subdistrictBoundaries) {
      fetchBoundaryGeoJson('subdistricts')
        .then(setSubdistrictBoundaries)
        .catch(() => {});
    }
  }, [showSubdistricts, subdistrictBoundaries]);

  const visiblePoints = useMemo(() => {
    return (data.points || []).filter((p) => {
      if (sourceFilter !== 'all' && p.sourceKey !== sourceFilter) return false;
      if (severityFilter !== 'all' && p.status.toLowerCase() !== severityFilter) {
        return false;
      }
      return true;
    });
  }, [data.points, sourceFilter, severityFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Leaflet GIS Intelligence Map"
        title="Pollution Intelligence Map"
        description="Verified Tamil Nadu government monitoring stations overlaid on real District (38) and Subdistrict/Taluk (216) boundary polygons. Entire Taluks are never shaded from sparse points."
        badge={
          <Badge tone="emerald">
            public_verified · {data.points?.length || 0} stations
          </Badge>
        }
      />

      <LocationSelector compact />

      <Card className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#A8B8BE]">Boundaries:</span>
          <button
            type="button"
            onClick={() => setShowDistricts((v) => !v)}
            className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              showDistricts
                ? 'border-[#62BBD0] bg-[#62BBD0]/18 text-[#E5EEF0]'
                : 'border-[#A8B8BE]/20 bg-[#15232C] text-[#A8B8BE]'
            }`}
          >
            District Polygons (38)
          </button>
          <button
            type="button"
            onClick={() => setShowSubdistricts((v) => !v)}
            className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              showSubdistricts
                ? 'border-[#159F91] bg-[#159F91]/20 text-[#E5EEF0]'
                : 'border-[#A8B8BE]/20 bg-[#15232C] text-[#A8B8BE]'
            }`}
          >
            Taluk / Subdistrict Outlines (216)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            aria-label="Filter by source agency"
            className="rounded-xl border border-[#A8B8BE]/25 bg-[#15232C] px-3 py-1.5 text-xs text-[#E5EEF0] focus:border-[#62BBD0] focus:outline-none"
          >
            <option value="all">All Agencies ({visiblePoints.length})</option>
            <option value="cgwb_2023">CGWB 2023 Groundwater</option>
            <option value="nwdp_gw">NWDP TN Groundwater</option>
            <option value="cwc_river">CWC River Stations</option>
            <option value="cpcb_sw">CPCB Surface Water</option>
          </select>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            aria-label="Filter by severity"
            className="rounded-xl border border-[#A8B8BE]/25 bg-[#15232C] px-3 py-1.5 text-xs text-[#E5EEF0] focus:border-[#62BBD0] focus:outline-none"
          >
            <option value="all">All Severities</option>
            <option value="low">Low</option>
            <option value="moderate">Moderate</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
            <option value="insufficient data">Insufficient Data</option>
          </select>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <TamilNaduPollutionMap
            points={visiblePoints}
            layers={{ water: true, soil: true, air: true }}
            selectedTaluk={selectedTaluk}
            districtBoundaries={districtBoundaries}
            subdistrictBoundaries={subdistrictBoundaries}
            showDistricts={showDistricts}
            showSubdistricts={showSubdistricts}
            onSelectPoint={setSelectedPoint}
            height={520}
          />
        </div>

        <Card className="space-y-4 xl:col-span-4">
          <div className="flex items-center gap-2 text-[#E5EEF0]">
            <MapPin className="h-4 w-4 text-[#159F91]" aria-hidden="true" />
            <h2 className="text-base font-semibold">Verified Station Details</h2>
          </div>

          {selectedPoint ? (
            <div className="space-y-4 text-xs">
              <div className="tq-card-secondary space-y-2 rounded-xl p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#E5EEF0]">
                      {selectedPoint.stationName}
                    </p>
                    <p className="text-[#A8B8BE]">
                      {selectedPoint.taluk ? `${selectedPoint.taluk}, ` : ''}
                      {selectedPoint.district} District
                    </p>
                  </div>
                  <RiskBadge level={selectedPoint.status} />
                </div>
                <p className="text-[11px] text-[#A8B8BE]">
                  Agency:{' '}
                  <strong className="uppercase text-[#62BBD0]">
                    {selectedPoint.sourceKey}
                  </strong>{' '}
                  · Sampled: {selectedPoint.sampledDate || 'N/A'}
                </p>
                {selectedPoint.riverOrBody && (
                  <p className="text-[11px] text-[#A8B8BE]">
                    Water body: <span className="text-[#CBD8DC]">{selectedPoint.riverOrBody}</span>
                  </p>
                )}
                <p className="font-mono text-[11px] text-[#A8B8BE]">
                  {selectedPoint.lat.toFixed(4)}, {selectedPoint.lon.toFixed(4)}
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="font-semibold uppercase tracking-wider text-[#A8B8BE]">
                  Measured Parameters
                </p>
                <dl className="space-y-1.5">
                  {Object.entries(selectedPoint.summary || {}).map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-center justify-between rounded-lg border border-[#A8B8BE]/12 bg-[#15232C] px-3 py-2"
                    >
                      <dt className="uppercase text-[#A8B8BE]">{k}</dt>
                      <dd className="font-mono font-medium text-[#E5EEF0] tabular-nums">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="rounded-xl border border-[#A8B8BE]/12 bg-[#15232C] p-3 text-[11px] text-[#A8B8BE]">
                <p><strong className="text-[#E5EEF0]">Standard:</strong> {selectedPoint.standard}</p>
                <p className="mt-1"><strong className="text-[#E5EEF0]">Source:</strong> {selectedPoint.source}</p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#A8B8BE]/25 py-12 text-center text-xs text-[#A8B8BE]">
              <Globe2 className="mb-2 h-8 w-8 text-[#A8B8BE]/50" aria-hidden="true" />
              Click any marker on the map to inspect station measurements.
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
