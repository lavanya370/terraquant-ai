import { useEffect, useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import LocationSelector from '../components/LocationSelector.jsx';
import {
  Badge,
  Button,
  Card,
  LoadingState,
  PageHeader,
  RiskBadge,
} from '../components/ui/index.jsx';
import { useLocationContext } from '../hooks/useLocation.jsx';
import { fetchTalukTrends } from '../services/api.js';
import { downloadTextFile, toCsvString } from '../utils/csv.js';
import { formatTimestamp } from '../utils/formatters.js';

export default function ReportsPage() {
  const { analysis, loading, error, selectedTaluk, selectedTalukId } = useLocationContext();
  const [trends, setTrends] = useState(null);

  useEffect(() => {
    if (!selectedTalukId) return;
    fetchTalukTrends(selectedTalukId)
      .then(setTrends)
      .catch(() => setTrends(null));
  }, [selectedTalukId]);

  const handleDownloadCsv = () => {
    if (!analysis || analysis.datasetOrigin === 'none') return;

    const rows = [
      ...[...analysis.water.parameters, ...(analysis.water.extraParameters || [])].map((p) => ({
        medium: 'Water',
        parameter: p.label,
        value: p.value ?? '',
        unit: p.unit,
        standard: p.standard,
        limit: p.limitSummary,
        status: p.status,
        sampleDate: analysis.water.latestSampleDate || '',
        station: analysis.water.stations?.[0]?.stationName || '',
        source: analysis.water.source || '',
      })),
      ...analysis.soil.parameters.map((p) => ({
        medium: 'Soil',
        parameter: p.label,
        value: p.value ?? '',
        unit: p.unit,
        standard: p.standard,
        limit: p.limitSummary,
        status: p.status,
        sampleDate: analysis.soil.latestSampleDate || '',
        station: analysis.soil.stations?.[0]?.stationName || '',
        source: analysis.soil.source || '',
      })),
      ...analysis.air.parameters.map((p) => ({
        medium: 'Air',
        parameter: p.label,
        value: p.value ?? '',
        unit: p.unit,
        standard: p.standard,
        limit: p.averaging,
        status: p.status,
        sampleDate: analysis.air.latestSampleDate || '',
        station: analysis.air.stations?.[0]?.stationName || '',
        source: analysis.air.source || '',
      })),
    ];

    const csv = toCsvString(
      [
        { label: 'State', accessor: () => analysis.location.state },
        { label: 'District', accessor: () => analysis.location.district },
        { label: 'Taluk', accessor: () => analysis.location.taluk },
        { label: 'Pollution Category', key: 'medium' },
        { label: 'Parameter', key: 'parameter' },
        { label: 'Measured Value', key: 'value' },
        { label: 'Unit', key: 'unit' },
        { label: 'Sample Date / Cycle', key: 'sampleDate' },
        { label: 'Sampling Location', key: 'station' },
        { label: 'Original Data Source', key: 'source' },
        { label: 'Standard Reference', key: 'standard' },
        { label: 'Threshold / Averaging', key: 'limit' },
        { label: 'Risk Status', key: 'status' },
      ],
      rows,
    );
    downloadTextFile(
      csv,
      `terraquant-taluk-report-${analysis.location.id}.csv`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="tq-no-print space-y-6">
        <PageHeader
          eyebrow="Taluk Environmental Report"
          title="Environmental Report Generator"
          description="Generate a printable PDF and downloadable CSV environmental summary for your selected Tamil Nadu Taluk."
          actions={
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleDownloadCsv}
                disabled={!analysis || analysis.datasetOrigin === 'none'}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download CSV
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => window.print()}
                disabled={!analysis}
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print / Save PDF
              </Button>
            </>
          }
        />

        <LocationSelector compact />
      </div>

      {loading && <LoadingState label="Compiling Taluk environmental report..." />}
      {error && (
        <div role="alert" className="rounded-xl border border-[#C45D5D]/40 bg-[#C45D5D]/12 px-4 py-3 text-xs text-[#E6A3A3]">
          {error}
        </div>
      )}

      {!loading && analysis && (
        <Card className="tq-print-surface space-y-6">
          <div className="flex flex-col gap-3 border-b border-[#A8B8BE]/15 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#62BBD0]">
                TERRAQUANT AI — Environmental Assessment Report
              </p>
              <h2 className="mt-1 flex items-center gap-2 text-2xl font-bold text-[#E5EEF0]">
                <FileText className="h-5 w-5 text-[#159F91] tq-no-print" aria-hidden="true" />
                {analysis.location.taluk} Taluk, {analysis.location.district} District
              </h2>
              <p className="mt-1 text-xs text-[#A8B8BE]">
                State: {analysis.location.state} · Coordinates:{' '}
                {analysis.location.lat.toFixed(4)}, {analysis.location.lon.toFixed(4)} ·
                Generated: {formatTimestamp(new Date().toISOString())}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="emerald">Verified Government Data</Badge>
              <RiskBadge level={analysis.overallStatus} />
            </div>
          </div>

          {/* Water Section */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#62BBD0]">
              1. Water Pollution Analysis ({analysis.water.standard})
            </h3>
            <p className="text-xs text-[#A8B8BE]">
              Status: <strong className="text-[#E5EEF0]">{analysis.water.status}</strong> ·
              Stations: {analysis.water.uniqueStationCount ?? analysis.water.sampleCount} ·
              Latest Sample: {analysis.water.latestSampleDate || 'N/A'}
            </p>
            <div className="overflow-x-auto rounded-xl border border-[#A8B8BE]/15 bg-[#15232C]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#223740] text-[10px] uppercase tracking-wider text-[#E5EEF0]">
                  <tr>
                    <th className="px-3 py-2">Parameter</th>
                    <th className="px-3 py-2">Measured</th>
                    <th className="px-3 py-2">Standard Limit</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#A8B8BE]/10">
                  {[...analysis.water.parameters, ...(analysis.water.extraParameters || [])]
                    .filter((p) => p.value !== null)
                    .map((p) => (
                      <tr key={p.key}>
                        <td className="px-3 py-2 font-medium text-[#E5EEF0]">{p.label}</td>
                        <td className="px-3 py-2 tabular-nums text-[#CBD8DC]">
                          {p.value} {p.unit}
                        </td>
                        <td className="px-3 py-2 text-[#A8B8BE]">{p.limitSummary}</td>
                        <td className="px-3 py-2"><RiskBadge level={p.status} /></td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Soil Section */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#8ED6CE]">
              2. Soil Pollution &amp; Fertility Analysis ({analysis.soil.standard})
            </h3>
            <p className="text-xs text-[#A8B8BE]">
              Status: <strong className="text-[#E5EEF0]">{analysis.soil.status}</strong> ·
              Plots: {analysis.soil.sampleCount} · Cycle: {analysis.soil.latestSampleDate || 'N/A'}
            </p>
            <div className="overflow-x-auto rounded-xl border border-[#A8B8BE]/15 bg-[#15232C]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#223740] text-[10px] uppercase tracking-wider text-[#E5EEF0]">
                  <tr>
                    <th className="px-3 py-2">Parameter</th>
                    <th className="px-3 py-2">Measured</th>
                    <th className="px-3 py-2">Soil Guideline</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#A8B8BE]/10">
                  {analysis.soil.parameters
                    .filter((p) => p.value !== null)
                    .map((p) => (
                      <tr key={p.key}>
                        <td className="px-3 py-2 font-medium text-[#E5EEF0]">{p.label}</td>
                        <td className="px-3 py-2 tabular-nums text-[#CBD8DC]">
                          {p.value} {p.unit}
                        </td>
                        <td className="px-3 py-2 text-[#A8B8BE]">{p.limitSummary}</td>
                        <td className="px-3 py-2"><RiskBadge level={p.status} /></td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Air Section */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#CBD8DC]">
              3. Air Quality Analysis ({analysis.air.standard})
            </h3>
            <p className="text-xs text-[#A8B8BE]">
              AQI: <strong className="text-[#E5EEF0]">{analysis.air.aqi ?? 'N/A'}</strong>{' '}
              ({analysis.air.cpcbCategory}) · Latest Observation:{' '}
              {analysis.air.latestSampleDate || 'N/A'}
            </p>
            <div className="overflow-x-auto rounded-xl border border-[#A8B8BE]/15 bg-[#15232C]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#223740] text-[10px] uppercase tracking-wider text-[#E5EEF0]">
                  <tr>
                    <th className="px-3 py-2">Pollutant</th>
                    <th className="px-3 py-2">Measured</th>
                    <th className="px-3 py-2">Sub-Index</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#A8B8BE]/10">
                  {analysis.air.parameters.map((p) => (
                    <tr key={p.key}>
                      <td className="px-3 py-2 font-medium text-[#E5EEF0]">{p.label}</td>
                      <td className="px-3 py-2 tabular-nums text-[#CBD8DC]">
                        {p.value !== null ? `${p.value} ${p.unit}` : '—'}
                      </td>
                      <td className="px-3 py-2 text-[#A8B8BE]">
                        {p.subIndex !== null ? `${p.subIndex} (${p.cpcbCategory})` : '—'}
                      </td>
                      <td className="px-3 py-2"><RiskBadge level={p.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Historical Trends & AI Model Summary */}
          <section className="grid gap-4 sm:grid-cols-2">
            <div className="tq-card-secondary rounded-xl p-3.5 text-xs">
              <p className="font-semibold text-[#62BBD0]">4. Historical Trends Coverage</p>
              <p className="mt-1 text-[#CBD8DC]">
                Water: {trends?.waterSeries?.length || 0} month(s) / {trends?.waterYearly?.length || 0} year(s) ·
                Air: {trends?.airSeries?.length || 0} month(s) ·
                Soil: {trends?.soilSeries?.length || 0} Taluk comparison(s)
              </p>
            </div>
            <div className="tq-card-secondary rounded-xl p-3.5 text-xs">
              <p className="font-semibold text-[#159F91]">5. AI Prediction Models</p>
              <p className="mt-1 text-[#CBD8DC]">{analysis.mlPredictionStatus.note}</p>
            </div>
          </section>

          {/* Recommendations */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#159F91]">
              6. Recommended Preventive Actions ({analysis.recommendations.length})
            </h3>
            {analysis.recommendations.length === 0 ? (
              <p className="text-xs text-[#A8B8BE]">
                No flagged parameter exceedances for {selectedTaluk?.taluk || 'this Taluk'}.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {analysis.recommendations.map((rec) => (
                  <li key={rec.id} className="tq-card-secondary rounded-xl p-3">
                    <p className="font-semibold text-[#E5EEF0]">
                      [{rec.medium.toUpperCase()}] {rec.parameter} — {rec.severity}
                    </p>
                    <p className="mt-1 text-[#CBD8DC]">{rec.action}</p>
                    <p className="mt-1 text-[11px] text-[#A8B8BE]">
                      Stakeholders: {rec.whoShouldAct}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="border-t border-[#A8B8BE]/12 pt-3 text-[11px] text-[#A8B8BE]">
            <strong className="text-[#E5EEF0]">Official Sources:</strong>{' '}
            {[analysis.water.source, analysis.soil.source, analysis.air.source]
              .filter(Boolean)
              .join(' | ')}
          </section>
        </Card>
      )}
    </div>
  );
}
