import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Droplets, MapPin, RefreshCw } from 'lucide-react';
import LocationSelector from '../components/LocationSelector.jsx';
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
import { fetchVerifiedWater } from '../services/api.js';
import { downloadTextFile, toCsvString } from '../utils/csv.js';

export default function WaterAnalysisPage() {
  const { analysis, loading, error, selectedTaluk, refreshAnalysis } =
    useLocationContext();
  const [verifiedData, setVerifiedData] = useState(null);

  useEffect(() => {
    if (!selectedTaluk?.district) return;
    let active = true;
    fetchVerifiedWater({
      district: selectedTaluk.district,
      limit: 12,
    })
      .then((res) => {
        if (active) setVerifiedData(res);
      })
      .catch(() => {
        if (active) setVerifiedData(null);
      });
    return () => {
      active = false;
    };
  }, [selectedTaluk?.district]);

  const water = analysis?.water;

  const handleExportTalukCsv = () => {
    if (!water || water.sampleCount === 0) return;
    const dataStatus =
      water.datasetOrigin === 'public_verified'
        ? 'Verified Government Measurement (public_verified)'
        : 'Insufficient Verified Data';
    const csv = toCsvString(
      [
        { label: 'State', accessor: () => selectedTaluk?.state || '' },
        { label: 'District', accessor: () => selectedTaluk?.district || '' },
        { label: 'Taluk', accessor: () => selectedTaluk?.taluk || '' },
        { label: 'Pollution Category', accessor: () => 'Water' },
        { label: 'Parameter', key: 'label' },
        { label: 'Measured Value', key: 'value' },
        { label: 'Unit', key: 'unit' },
        { label: 'Sample Date', accessor: () => water.latestSampleDate || '' },
        { label: 'Sampling Location', accessor: () => water.stations?.[0]?.stationName || '' },
        { label: 'Original Data Source', accessor: () => water.source || 'Insufficient Verified Data' },
        { label: 'Data Status', accessor: () => dataStatus },
        { label: 'Standard Reference', key: 'limitSummary' },
        { label: 'Assessment Status', key: 'status' },
      ],
      water.parameters,
    );
    downloadTextFile(csv, `terraquant-water-${selectedTaluk?.id || 'taluk'}.csv`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Primary Module · BIS IS 10500:2012"
        title="Water Pollution Analysis"
        description="Inspect centrally managed Taluk-level water quality parameters (pH, TDS, Pb, As, Cd, Hg, Cr) evaluated against official BIS IS 10500:2012 limits."
        badge={water ? <RiskBadge level={water.status} /> : null}
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={handleExportTalukCsv}
            disabled={!water || water.sampleCount === 0}
            title={!water || water.sampleCount === 0 ? 'Insufficient Verified Data to export' : 'Download Taluk CSV'}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Taluk CSV
          </Button>
        }
      />

      <LocationSelector compact />

      {loading && <LoadingState label="Loading Taluk water quality analysis..." />}

      {!loading && error && (
        <Card className="flex flex-col items-start gap-3 border-[#C45D5D]/40 bg-[#C45D5D]/10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs text-[#E6A3A3]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C45D5D]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#F0B8B8]">Unable to load water analysis</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={refreshAnalysis}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </Card>
      )}

      {!loading && !error && water && (
        <>
          <Card className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="emerald">Verified Historical Measurement</Badge>
              <span className="text-[#CBD8DC]">
                <strong className="text-[#E5EEF0]">{water.uniqueStationCount ?? water.sampleCount}</strong> unique station(s) ·{' '}
                <strong className="text-[#E5EEF0]">{water.sampleCount}</strong> record(s) (
                {water.resolutionLevel === 'taluk' ? `${selectedTaluk?.taluk} Taluk` : `${selectedTaluk?.district} District`})
              </span>
            </div>
            <span className="text-[#A8B8BE]">
              Standard: {water.standard} · Latest: {water.latestSampleDate || 'N/A'}
            </span>
          </Card>

          {water.sourceBreakdown?.length > 0 && (
            <Card className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#E5EEF0]">
                  Agency Coverage Breakdown — {selectedTaluk?.district} District ({water.sampleCount} records / {water.uniqueStationCount ?? water.sampleCount} unique station names)
                </h2>
                <Badge tone="cyan">Verified Government Measurement</Badge>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {water.sourceBreakdown.map((src) => (
                  <div key={src.sourceKey} className="tq-card-secondary rounded-xl p-3 text-xs">
                    <p className="font-semibold uppercase text-[#62BBD0]">{src.sourceKey}</p>
                    <p className="mt-1 font-bold text-[#E5EEF0] tabular-nums">
                      {src.recordCount} records · {src.uniqueStationCount} unique
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#A8B8BE]">
                      {src.minDate || '—'} → {src.maxDate || '—'}
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[#A8B8BE]">
                Individual coordinates available: <strong className="text-[#E5EEF0]">{water.withCoordinatesCount ?? 0}/{water.sampleCount}</strong> · Explicitly Taluk-tagged: <strong className="text-[#E5EEF0]">{water.talukTaggedCount ?? 0}/{water.sampleCount}</strong> (remaining records are District-level stations with valid coordinates).
              </p>
            </Card>
          )}

          <div className="grid gap-3 text-[11px] sm:grid-cols-4">
            <div className="tq-card-secondary rounded-xl p-3">
              <p className="text-[#A8B8BE]">1. Verified Real Measurements</p>
              <p className="mt-1 font-semibold text-[#93D4C0]">
                {verifiedData
                  ? `${verifiedData.groundwater.totalMatched} GW · ${verifiedData.cpcbSurfaceWater.totalMatched} CPCB (${selectedTaluk?.district})`
                  : `${water.sampleCount} active station(s)`}
              </p>
            </div>
            <div className="tq-card-secondary rounded-xl p-3">
              <p className="text-[#A8B8BE]">2. Calculated Assessment</p>
              <p className="mt-1 font-semibold text-[#62BBD0]">BIS IS 10500:2012</p>
            </div>
            <div className="tq-card-secondary rounded-xl p-3">
              <p className="text-[#A8B8BE]">3. AI Predictions</p>
              <p className="mt-1 font-semibold text-[#93D4C0]">RF TDS Model Deployed</p>
            </div>
            <div className="tq-card-secondary rounded-xl p-3">
              <p className="text-[#A8B8BE]">4. Pb / As / Hg Heavy Metals</p>
              <p className="mt-1 font-semibold text-[#E8CA94]">
                Insufficient Verified Data
              </p>
            </div>
          </div>

          {water.extraParameters?.length > 0 && (
            <Card className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#E5EEF0]">
                  Water Quality Ions, Oxygenation &amp; Trace Elements (CGWB / NWDP / CWC / CPCB)
                </h2>
                <Badge tone="emerald">public_verified</Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {water.extraParameters.map((ep) => (
                  <div key={ep.key} className="tq-card-secondary space-y-1.5 rounded-xl p-3.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-[#E5EEF0]">{ep.label}</span>
                      <RiskBadge level={ep.status} />
                    </div>
                    <p className="text-xl font-bold text-[#62BBD0] tabular-nums">
                      {ep.value !== null ? ep.value : '—'}{' '}
                      <span className="text-xs font-normal text-[#A8B8BE]">{ep.unit}</span>
                    </p>
                    <p className="text-[11px] text-[#A8B8BE]">{ep.limitSummary}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Verified Government Water Records for Selected District */}
          {verifiedData && verifiedData.groundwater.totalMatched > 0 && (
            <Card className="space-y-3 border-[#2D9C7D]/35">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#2D9C7D]" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-[#E5EEF0]">
                    Verified Government Groundwater Wells — {selectedTaluk?.district} District
                  </h2>
                </div>
                <Badge tone="emerald">
                  public_verified · {verifiedData.groundwater.totalMatched} wells
                </Badge>
              </div>
              <p className="text-[11px] text-[#A8B8BE]">
                Source: {verifiedData.groundwater.source} (heavy metals Pb/As/Cd/Hg/Cr are not included in this dataset). Showing up to {verifiedData.groundwater.returned} real stations:
              </p>
              <div className="overflow-x-auto rounded-xl border border-[#A8B8BE]/15 bg-[#15232C]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#223740] text-[10px] uppercase tracking-wider text-[#E5EEF0]">
                    <tr>
                      <th className="px-3 py-2">Station</th>
                      <th className="px-3 py-2">Taluk</th>
                      <th className="px-3 py-2">Last Sample</th>
                      <th className="px-3 py-2">pH</th>
                      <th className="px-3 py-2">TDS (mg/L)</th>
                      <th className="px-3 py-2">NO₃ (mg/L)</th>
                      <th className="px-3 py-2">F (mg/L)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#A8B8BE]/10">
                    {verifiedData.groundwater.records.map((rec) => (
                      <tr key={rec.station_code}>
                        <td className="whitespace-nowrap px-3 py-2 font-medium text-[#E5EEF0]">{rec.station_name}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-[#A8B8BE]">{rec.taluk || '—'}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-[#A8B8BE]">{rec.last_sample || '—'}</td>
                        <td className="px-3 py-2 tabular-nums text-[#CBD8DC]">{rec.ph ?? '—'}</td>
                        <td className="px-3 py-2 tabular-nums text-[#62BBD0]">{rec.tds_mg_l ?? '—'}</td>
                        <td className="px-3 py-2 tabular-nums text-[#CBD8DC]">{rec.nitrate_mg_l ?? '—'}</td>
                        <td className="px-3 py-2 tabular-nums text-[#CBD8DC]">{rec.fluoride_mg_l ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {water.sampleCount === 0 ? (
            <EmptyState
              title="Insufficient Verified Data"
              description={`No water quality monitoring records (pH, TDS, Lead, Arsenic, Cadmium, Mercury, Chromium) are currently stored for ${selectedTaluk?.taluk || 'this Taluk'}. Datasets are ingested centrally by administrators — users are not required to upload CSV files.`}
            />
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {water.parameters.map((p) => (
                  <Card key={p.key} className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#E5EEF0]">{p.label}</p>
                        <p className="text-[11px] text-[#62BBD0]">{p.limitSummary}</p>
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
                    <p className="text-[10px] text-[#A8B8BE]/80">
                      Standard: {p.standard}
                    </p>
                  </Card>
                ))}
              </div>

              <Card className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#62BBD0]" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-[#E5EEF0]">
                      Water Sampling Locations ({water.stations.length})
                    </h2>
                  </div>
                  <Badge tone="amber">Latest: {water.latestSampleDate}</Badge>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {water.stations.map((st) => (
                    <div key={st.id} className="tq-card-secondary rounded-xl p-4 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#E5EEF0]">
                          <Droplets className="h-3.5 w-3.5 text-[#62BBD0]" aria-hidden="true" />
                          {st.stationName}
                        </span>
                        <Badge tone="slate">{st.sampledDate}</Badge>
                      </div>
                      <p className="mt-1 text-[#A8B8BE]">
                        Coords: {st.lat.toFixed(4)}, {st.lon.toFixed(4)} · {st.source}
                      </p>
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
