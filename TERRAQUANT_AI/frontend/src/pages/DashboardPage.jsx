import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BrainCircuit,
  Droplets,
  FileText,
  Globe2,
  Layers,
  RefreshCw,
  Server,
  ShieldCheck,
  Wind,
} from 'lucide-react';
import LocationSelector from '../components/LocationSelector.jsx';
import TamilNaduPollutionMap from '../components/map/TamilNaduPollutionMap.jsx';
import {
  Badge,
  Button,
  Card,
  LoadingState,
  MetricCard,
  PageHeader,
  RiskBadge,
} from '../components/ui/index.jsx';
import { useHealthCheck } from '../hooks/useHealthCheck.js';
import { useLocationContext } from '../hooks/useLocation.jsx';
import { fetchBoundaryGeoJson, fetchMapPoints } from '../services/api.js';

export default function DashboardPage() {
  const { status: apiStatus, refresh: refreshApi } = useHealthCheck();
  const { analysis, loading, error, selectedTaluk, refreshAll } = useLocationContext();

  const [mapPoints, setMapPoints] = useState([]);
  const [districtBoundaries, setDistrictBoundaries] = useState(null);
  const [layers, setLayers] = useState({ water: true, soil: true, air: true });
  const [selectedPoint, setSelectedPoint] = useState(null);

  useEffect(() => {
    fetchMapPoints()
      .then((res) => setMapPoints(res.points || []))
      .catch(() => {});
    fetchBoundaryGeoJson('districts')
      .then(setDistrictBoundaries)
      .catch(() => {});
  }, []);

  const water = analysis?.water;
  const soil = analysis?.soil;
  const air = analysis?.air;
  const recs = analysis?.recommendations || [];

  const toggleLayer = (key) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Taluk Environmental Intelligence"
        title={
          selectedTaluk
            ? `${selectedTaluk.taluk} Taluk Dashboard`
            : 'Main Dashboard'
        }
        description={
          selectedTaluk
            ? `${selectedTaluk.district} District, ${selectedTaluk.state} — Water (BIS IS 10500:2012) and Soil (CCME) primary overview, with Air (CPCB NAQI) additional status.`
            : 'Select a Tamil Nadu Taluk to inspect environmental quality status.'
        }
        badge={
          analysis ? <RiskBadge level={analysis.overallStatus} /> : null
        }
        actions={
          <>
            <Link to="/reports">
              <Button variant="secondary" size="sm">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Taluk Report
              </Button>
            </Link>
            <Link to="/recommendations">
              <Button variant="primary" size="sm">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Get Solutions
              </Button>
            </Link>
          </>
        }
      />

      {/* Primary Action: CHECK YOUR AREA */}
      <LocationSelector compact />

      {loading && <LoadingState label="Loading Taluk pollution assessment..." />}
      {!loading && error && (
        <Card className="flex flex-col items-start gap-3 border-[#C45D5D]/40 bg-[#C45D5D]/10 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#E6A3A3]">{error}</p>
          <Button variant="secondary" size="sm" onClick={refreshAll}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry Connection
          </Button>
        </Card>
      )}

      {!loading && !error && analysis && (
        <>
          {/* KPI Summary: Water & Soil primary, Air secondary */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Water Status (Primary)"
              value={water.status}
              sublabel={`${water.uniqueStationCount ?? water.sampleCount} station(s) · ${water.latestSampleDate || 'N/A'}`}
              icon={Droplets}
              accent={
                water.status === 'Critical'
                  ? 'rose'
                  : water.status === 'High' || water.status === 'Moderate'
                    ? 'amber'
                    : 'cyan'
              }
            />
            <MetricCard
              label="Soil Status (Primary)"
              value={soil.status}
              sublabel={`${soil.sampleCount} Soil Health Card plot(s)`}
              icon={Layers}
              accent={
                soil.status === 'Critical'
                  ? 'rose'
                  : soil.status === 'High' || soil.status === 'Moderate'
                    ? 'amber'
                    : 'teal'
              }
            />
            <MetricCard
              label="Air Quality (Historical)"
              value={air.aqi !== null ? `AQI ${air.aqi}` : air.status}
              sublabel={`${air.cpcbCategory} · ${air.latestSampleDate || 'No station'}`}
              icon={Wind}
              accent="cyan"
            />
            <MetricCard
              label="Targeted Solutions"
              value={recs.length}
              unit="actions"
              sublabel="Matched to flagged pollutants"
              icon={ShieldCheck}
              accent="emerald"
            />
          </div>

          {/* Water & Soil Parameter Focus */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#E5EEF0]">
                    Water Pollution Parameters
                  </h2>
                  <p className="text-xs text-[#A8B8BE]">{water.standard}</p>
                </div>
                <Link
                  to="/water-analysis"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#62BBD0]"
                >
                  Details <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="space-y-2">
                {[...water.parameters, ...(water.extraParameters || [])]
                  .filter((p) => p.value !== null)
                  .slice(0, 7)
                  .map((p) => (
                    <div
                      key={p.key}
                      className="tq-card-secondary flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-[#E5EEF0]">{p.label}</span>
                        <span className="ml-2 text-[#A8B8BE]">{p.limitSummary}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-semibold text-[#E5EEF0] tabular-nums">
                          {p.value} {p.unit}
                        </span>
                        <RiskBadge level={p.status} />
                      </div>
                    </div>
                  ))}
              </div>
            </Card>

            <Card className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#E5EEF0]">
                    Soil Contamination Parameters
                  </h2>
                  <p className="text-xs text-[#A8B8BE]">{soil.standard}</p>
                </div>
                <Link
                  to="/soil-analysis"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#8ED6CE]"
                >
                  Details <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="space-y-2">
                {soil.parameters.slice(0, 7).map((p) => (
                  <div
                    key={p.key}
                    className="tq-card-secondary flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#E5EEF0]">{p.label}</span>
                      <span className="ml-2 text-[#A8B8BE]">{p.limitSummary}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-semibold text-[#E5EEF0] tabular-nums">
                        {p.value !== null ? `${p.value} ${p.unit}` : '—'}
                      </span>
                      <RiskBadge level={p.status} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Interactive Leaflet GIS Map + Solutions / ML Readiness */}
          <div className="grid gap-6 xl:grid-cols-12">
            <Card className="space-y-4 xl:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Globe2 className="h-4 w-4 text-[#62BBD0]" aria-hidden="true" />
                  <div>
                    <h2 className="text-base font-semibold text-[#E5EEF0]">
                      Tamil Nadu Pollution Intelligence Map
                    </h2>
                    <p className="text-xs text-[#A8B8BE]">
                      Individual sample stations only — Taluks are not shaded until coverage supports aggregation
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['water', 'soil', 'air']).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => toggleLayer(m)}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize transition ${
                        layers[m]
                          ? 'bg-[#159F91] text-[#E5EEF0]'
                          : 'bg-[#223740] text-[#A8B8BE]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                  <Link
                    to="/map"
                    className="ml-1 text-xs font-semibold text-[#62BBD0]"
                  >
                    Full Map →
                  </Link>
                </div>
              </div>

              <TamilNaduPollutionMap
                points={mapPoints}
                layers={layers}
                selectedTaluk={selectedTaluk}
                districtBoundaries={districtBoundaries}
                showDistricts
                onSelectPoint={setSelectedPoint}
                height={380}
              />

              {selectedPoint && (
                <div className="tq-card-secondary flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-xs">
                  <span>
                    <strong className="text-[#E5EEF0]">{selectedPoint.stationName}</strong>{' '}
                    <span className="text-[#A8B8BE]">
                      ({selectedPoint.medium} · {selectedPoint.sampledDate})
                    </span>
                  </span>
                  <RiskBadge level={selectedPoint.status} />
                </div>
              )}
            </Card>

            <div className="space-y-6 xl:col-span-4">
              <Card className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-[#E5EEF0]">
                    Priority Recommendations
                  </h2>
                  <Link
                    to="/recommendations"
                    className="text-xs font-semibold text-[#62BBD0]"
                  >
                    View All →
                  </Link>
                </div>
                {recs.length === 0 ? (
                  <p className="text-xs leading-relaxed text-[#A8B8BE]">
                    No elevated parameters are currently flagged for{' '}
                    {selectedTaluk?.taluk || 'this Taluk'}. When measurements exceed
                    reference standards, targeted actions appear here.
                  </p>
                ) : (
                  <ul className="space-y-2.5 text-xs">
                    {recs.slice(0, 3).map((rec) => (
                      <li key={rec.id} className="tq-card-secondary rounded-xl p-3">
                        <div className="flex items-center justify-between gap-2">
                          <Badge tone={rec.medium === 'water' ? 'cyan' : rec.medium === 'soil' ? 'teal' : 'slate'}>
                            {rec.medium.toUpperCase()} · {rec.parameter}
                          </Badge>
                          <RiskBadge level={rec.severity} />
                        </div>
                        <p className="mt-1.5 text-[#E5EEF0]">{rec.issue}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BrainCircuit className="h-4 w-4 text-[#159F91]" aria-hidden="true" />
                    <h2 className="text-sm font-semibold text-[#E5EEF0]">
                      AI Prediction Status
                    </h2>
                  </div>
                  <Badge tone={analysis.mlPredictionStatus?.trainedModelAvailable ? 'emerald' : 'amber'}>
                    {analysis.mlPredictionStatus?.trainedModelAvailable ? 'Models Active' : 'Pending Training'}
                  </Badge>
                </div>
                <p className="text-xs leading-relaxed text-[#A8B8BE]">
                  {analysis.mlPredictionStatus?.note}
                </p>
                <Link to="/prediction">
                  <Button variant="secondary" size="sm" className="w-full">
                    Open Prediction Workspace
                  </Button>
                </Link>
              </Card>
            </div>
          </div>
        </>
      )}

      {/* Subtle Technical Backend Server Status Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A8B8BE]/15 bg-[#15232C] px-4 py-2.5 text-xs text-[#A8B8BE]">
        <div className="flex items-center gap-2">
          <Server className="h-3.5 w-3.5 text-[#A8B8BE]" aria-hidden="true" />
          <span>
            Backend API Server Status (<code className="text-[#E5EEF0]">GET /api/health</code>):
          </span>
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              apiStatus === 'online'
                ? 'text-[#93D4C0]'
                : apiStatus === 'offline'
                  ? 'text-[#E6A3A3]'
                  : 'text-[#E8CA94]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                apiStatus === 'online'
                  ? 'bg-[#2D9C7D]'
                  : apiStatus === 'offline'
                    ? 'bg-[#C45D5D]'
                    : 'bg-[#C9923B] animate-pulse'
              }`}
              aria-hidden="true"
            />
            {apiStatus === 'online'
              ? 'Connected'
              : apiStatus === 'offline'
                ? 'Offline'
                : 'Checking'}
          </span>
        </div>
        <button
          type="button"
          onClick={refreshApi}
          className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#62BBD0] hover:text-[#9FD6E4]"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          Recheck
        </button>
      </div>
    </div>
  );
}
