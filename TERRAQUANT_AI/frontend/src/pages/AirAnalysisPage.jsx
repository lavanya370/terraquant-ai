import { AlertCircle, Info, MapPin, RefreshCw, Wind } from 'lucide-react';
import LocationSelector from '../components/LocationSelector.jsx';
import { PollutionBarChart } from '../components/charts/Charts.jsx';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingState,
  MetricCard,
  PageHeader,
  RiskBadge,
} from '../components/ui/index.jsx';
import { useLocationContext } from '../hooks/useLocation.jsx';

export default function AirAnalysisPage() {
  const { analysis, loading, error, selectedTaluk, refreshAnalysis } =
    useLocationContext();
  const air = analysis?.air;

  const chartData = (air?.parameters || [])
    .filter((p) => p.subIndex !== null)
    .map((p) => ({
      parameter: p.label,
      subIndex: p.subIndex,
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Additional Monitoring Module · CPCB NAQI"
        title="Air Pollution Analysis"
        description="Inspect ambient air monitoring readings (PM2.5, PM10, NO₂, SO₂, CO, O₃) and official CPCB National Air Quality Index sub-indices for your selected Tamil Nadu Taluk."
        badge={<Badge tone="cyan">CPCB NAQI Methodology</Badge>}
      />

      <LocationSelector compact />

      {loading && <LoadingState label="Loading Taluk air quality assessment..." />}
      {!loading && error && (
        <Card className="flex flex-col items-start gap-3 border-[#C45D5D]/40 bg-[#C45D5D]/10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs text-[#E6A3A3]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C45D5D]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#F0B8B8]">Unable to load air quality analysis</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={refreshAnalysis}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </Card>
      )}

      {!loading && !error && air && (
        <>
          <Card className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="cyan">Verified Historical Measurement</Badge>
              <span className="text-[#CBD8DC]">{air.missingDataNote}</span>
            </div>
            <span className="text-[#A8B8BE]">Latest: {air.latestSampleDate || '—'}</span>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="CPCB AQI"
              value={air.aqi !== null ? air.aqi : '—'}
              unit={air.aqi !== null ? '/ 500' : ''}
              sublabel={air.cpcbCategory}
              icon={Wind}
              accent={
                air.status === 'Critical'
                  ? 'rose'
                  : air.status === 'High' || air.status === 'Moderate'
                    ? 'amber'
                    : 'cyan'
              }
            />
            <MetricCard
              label="Air Risk Status"
              value={air.status}
              sublabel={
                air.dominantPollutant
                  ? `Dominant: ${air.dominantPollutant}`
                  : 'Minimum 3 pollutants + PM required'
              }
              icon={Info}
              accent="teal"
            />
            <MetricCard
              label="Monitoring Stations"
              value={air.sampleCount}
              unit="record(s)"
              sublabel={selectedTaluk ? `${selectedTaluk.taluk}, ${selectedTaluk.district}` : '—'}
              icon={MapPin}
              accent="cyan"
            />
            <MetricCard
              label="Latest Reading Date"
              value={air.latestSampleDate || '—'}
              sublabel={air.source || 'No station loaded'}
              icon={Wind}
              accent="emerald"
            />
          </div>

          {air.sampleCount === 0 ? (
            <EmptyState
              title="Insufficient Verified Data"
              description={`No ambient air quality monitoring records (PM2.5, PM10, NO₂, SO₂, CO, O₃) are currently available for ${selectedTaluk?.taluk || 'this Taluk'}. Real CPCB CAAQMS data is pending integration.`}
            />
          ) : (
            <>
              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="space-y-4 lg:col-span-7">
                  <div>
                    <h2 className="text-base font-semibold text-[#E5EEF0]">
                      Pollutant Sub-Indices (CPCB NAQI)
                    </h2>
                    <p className="text-xs text-[#A8B8BE]">{air.ruleNote}</p>
                  </div>
                  <PollutionBarChart
                    data={chartData}
                    xKey="parameter"
                    height={270}
                    bars={[
                      {
                        dataKey: 'subIndex',
                        name: 'CPCB Sub-Index',
                        color: '#62BBD0',
                      },
                    ]}
                  />
                </Card>

                <Card className="space-y-3 lg:col-span-5">
                  <h2 className="text-base font-semibold text-[#E5EEF0]">
                    Monitoring Station Details
                  </h2>
                  <ul className="space-y-2.5 text-xs">
                    {air.stations.map((st) => (
                      <li
                        key={st.id}
                        className="tq-card-secondary rounded-xl p-3.5"
                      >
                        <p className="font-semibold text-[#E5EEF0]">
                          {st.stationName}
                        </p>
                        <p className="mt-0.5 text-[#A8B8BE]">
                          City: {st.city || '—'} · District: {st.district || '—'}
                        </p>
                        <p className="mt-0.5 text-[#A8B8BE]">
                          Latest: {st.sampledDate} · {st.source}
                        </p>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {air.parameters.map((p) => (
                  <Card key={p.key} className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#E5EEF0]">
                          {p.label}
                        </p>
                        <p className="text-[11px] text-[#A8B8BE]">
                          {p.averaging}
                        </p>
                      </div>
                      <RiskBadge level={p.status} />
                    </div>
                    <p className="text-2xl font-bold text-[#E5EEF0] tabular-nums">
                      {p.value !== null ? p.value : '—'}{' '}
                      <span className="text-xs font-medium text-[#A8B8BE]">
                        {p.unit}
                      </span>
                    </p>
                    <p className="text-xs text-[#CBD8DC]">
                      Sub-Index:{' '}
                      <strong className="text-[#62BBD0]">
                        {p.subIndex !== null ? `${p.subIndex} (${p.cpcbCategory})` : 'Insufficient Data'}
                      </strong>
                    </p>
                    <p className="text-[11px] leading-relaxed text-[#A8B8BE]">
                      {p.explanation}
                    </p>
                  </Card>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
