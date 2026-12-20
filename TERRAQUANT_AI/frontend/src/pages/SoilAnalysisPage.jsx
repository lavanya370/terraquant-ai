import { AlertCircle, Download, Layers, MapPin, RefreshCw } from 'lucide-react';
import LocationSelector from '../components/LocationSelector.jsx';
import { PollutionBarChart } from '../components/charts/Charts.jsx';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingState,
  PageHeader,
  RiskBadge,
} from '../components/ui/index.jsx';
import { useLocationContext } from '../hooks/useLocation.jsx';
import { downloadTextFile, toCsvString } from '../utils/csv.js';

export default function SoilAnalysisPage() {
  const { analysis, loading, error, selectedTaluk, refreshAnalysis } =
    useLocationContext();

  const soil = analysis?.soil;

  const handleExportTalukCsv = () => {
    if (!soil || soil.sampleCount === 0) return;
    const csv = toCsvString(
      [
        { label: 'State', accessor: () => selectedTaluk?.state || '' },
        { label: 'District', accessor: () => selectedTaluk?.district || '' },
        { label: 'Taluk', accessor: () => selectedTaluk?.taluk || '' },
        { label: 'Pollution Category', accessor: () => 'Soil' },
        { label: 'Parameter', key: 'label' },
        { label: 'Measured Value', key: 'value' },
        { label: 'Unit', key: 'unit' },
        { label: 'Sample Cycle', accessor: () => soil.latestSampleDate || '' },
        { label: 'Sampling Location', accessor: () => soil.stations?.[0]?.stationName || '' },
        { label: 'Original Data Source', accessor: () => soil.source || '' },
        { label: 'Data Status', accessor: () => 'Verified Government Measurement' },
        { label: 'Guideline Reference', key: 'limitSummary' },
        { label: 'Assessment Status', key: 'status' },
      ],
      soil.parameters,
    );
    downloadTextFile(csv, `terraquant-soil-${selectedTaluk?.id || 'taluk'}.csv`);
  };

  const nutrientChart = (soil?.parameters || [])
    .filter((p) => ['nitrogen', 'phosphorus', 'potassium'].includes(p.key) && p.value !== null)
    .map((p) => ({ name: p.label.replace('Available ', ''), value: p.value }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Soil Health Card & Agronomic Assessment"
        title="Soil Pollution & Fertility Analysis"
        description="Verified SLUSI Soil Health Card measurements (pH, EC, Organic Carbon, N, P, K, and micronutrients) across Tamil Nadu districts and Taluks."
        badge={soil ? <RiskBadge level={soil.status} /> : null}
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={handleExportTalukCsv}
            disabled={!soil || soil.sampleCount === 0}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Soil CSV
          </Button>
        }
      />

      <LocationSelector compact />

      {loading && <LoadingState label="Loading Soil Health Card data..." />}

      {!loading && error && (
        <Card className="flex flex-col items-start gap-3 border-[#C45D5D]/40 bg-[#C45D5D]/10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs text-[#E6A3A3]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C45D5D]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#F0B8B8]">Unable to load soil analysis</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={refreshAnalysis}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </Card>
      )}

      {!loading && !error && soil && (
        <>
          {soil.sampleCount === 0 ? (
            <EmptyState
              title="No Soil Records Available"
              description={`No SLUSI Soil Health Card records are currently available for ${selectedTaluk?.district || 'this District'}.`}
            />
          ) : (
            <>
              <Card className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="emerald">Verified Government Measurement</Badge>
                  <span className="text-[#CBD8DC]">
                    <strong className="text-[#E5EEF0]">{soil.sampleCount}</strong> Soil Health Card plots (
                    {soil.resolutionLevel === 'taluk'
                      ? `${selectedTaluk?.taluk} Taluk`
                      : `${selectedTaluk?.district} District`}
                    )
                  </span>
                </div>
                <span className="text-[#A8B8BE]">
                  Source: {soil.source} {soil.latestSampleDate ? `· Cycle ${soil.latestSampleDate}` : ''}
                </span>
              </Card>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {soil.parameters.map((p) => (
                  <Card key={p.key} className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#E5EEF0]">{p.label}</p>
                        <p className="text-[11px] text-[#8ED6CE]">{p.limitSummary}</p>
                      </div>
                      <RiskBadge level={p.status} />
                    </div>
                    <p className="text-2xl font-bold text-[#E5EEF0] tabular-nums">
                      {p.value !== null ? p.value : '—'}{' '}
                      <span className="text-xs font-medium text-[#A8B8BE]">{p.unit}</span>
                    </p>
                    <p className="text-[11px] leading-relaxed text-[#A8B8BE]">
                      {p.explanation}
                    </p>
                  </Card>
                ))}
              </div>

              {nutrientChart.length > 0 && (
                <Card className="space-y-3">
                  <h2 className="text-base font-semibold text-[#E5EEF0]">
                    Macronutrient Profile (N · P · K in kg/ha)
                  </h2>
                  <PollutionBarChart
                    data={nutrientChart}
                    xKey="name"
                    height={230}
                    bars={[{ dataKey: 'value', name: 'Mean Concentration (kg/ha)', color: '#159F91' }]}
                  />
                </Card>
              )}

              {soil.heavyMetals?.length > 0 && (
                <Card className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-[#E5EEF0]">
                      Trace Heavy Metals (CCME Soil Guidelines)
                    </h2>
                    <span className="text-[11px] text-[#A8B8BE]">
                      Not included in agricultural Soil Health Card panels
                    </span>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                    {soil.heavyMetals.map((hm) => (
                      <div key={hm.key} className="tq-card-secondary rounded-xl p-3 text-xs">
                        <p className="font-semibold text-[#E5EEF0]">{hm.label}</p>
                        <p className="mt-1 text-[#A8B8BE]">{hm.limitSummary}</p>
                        <div className="mt-2">
                          <RiskBadge level={hm.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              <Card className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#159F91]" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-[#E5EEF0]">
                      Sampled Village &amp; Taluk Plots ({soil.stations.length} shown of {soil.sampleCount})
                    </h2>
                  </div>
                  {soil.latestSampleDate && <Badge tone="teal">Cycle: {soil.latestSampleDate}</Badge>}
                </div>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {soil.stations.slice(0, 12).map((st) => (
                    <div key={st.id} className="tq-card-secondary rounded-xl p-3.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#E5EEF0]">
                          <Layers className="h-3.5 w-3.5 text-[#159F91]" aria-hidden="true" />
                          {st.stationName}
                        </span>
                        <Badge tone="slate">{st.taluk || st.district}</Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-[#A8B8BE]">
                        pH: {st.parameters?.ph ?? '—'} · EC: {st.parameters?.ec_ds_m ?? '—'} dS/m · OC: {st.parameters?.oc_pct ?? '—'}%
                      </p>
                      {st.lat != null && st.lon != null && (
                        <p className="mt-0.5 font-mono text-[10px] text-[#A8B8BE]">
                          {st.lat.toFixed(4)}, {st.lon.toFixed(4)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
