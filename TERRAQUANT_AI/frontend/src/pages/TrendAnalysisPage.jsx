import { useEffect, useState } from 'react';
import LocationSelector from '../components/LocationSelector.jsx';
import { ComparisonLineChart, PollutionBarChart } from '../components/charts/Charts.jsx';
import {
  Badge,
  Card,
  EmptyState,
  LoadingState,
  PageHeader,
} from '../components/ui/index.jsx';
import { useLocationContext } from '../hooks/useLocation.jsx';
import { fetchTalukTrends } from '../services/api.js';

export default function TrendAnalysisPage() {
  const { selectedTalukId, selectedTaluk } = useLocationContext();
  const [trends, setTrends] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [waterParam, setWaterParam] = useState('tds');
  const [airParam, setAirParam] = useState('pm25');
  const [soilParam, setSoilParam] = useState('oc');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchTalukTrends(selectedTalukId)
      .then((res) => {
        if (active) setTrends(res);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load Taluk trends.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedTalukId]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Temporal & Spatial Comparisons"
        title="Pollution Trend Analysis"
        description="Monthly and yearly water and air quality trajectories alongside Taluk-by-Taluk Soil Health Card comparisons."
        badge={<Badge tone="emerald">Verified Historical Data</Badge>}
      />

      <LocationSelector compact />

      {loading && <LoadingState label="Loading historical trends..." />}
      {error && (
        <div role="alert" className="rounded-xl border border-[#C45D5D]/40 bg-[#C45D5D]/12 px-4 py-3 text-xs text-[#E6A3A3]">
          {error}
        </div>
      )}

      {!loading && trends && (
        <>
          {/* Water Monthly + Yearly */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#E5EEF0]">
                    Water Quality Monthly Trend — {selectedTaluk?.district} District
                  </h2>
                  <p className="text-xs text-[#A8B8BE]">
                    {trends.waterSeries.length} dated month(s)
                  </p>
                </div>
                {trends.waterSufficient && (
                  <select
                    value={waterParam}
                    onChange={(e) => setWaterParam(e.target.value)}
                    className="rounded-xl border border-[#A8B8BE]/25 bg-[#15232C] px-3 py-1.5 text-xs text-[#E5EEF0] focus:border-[#62BBD0] focus:outline-none"
                  >
                    <option value="tds">TDS (mg/L)</option>
                    <option value="ec">EC (µS/cm)</option>
                    <option value="nitrate">Nitrate NO₃ (mg/L)</option>
                    <option value="fluoride">Fluoride F (mg/L)</option>
                    <option value="chloride">Chloride Cl (mg/L)</option>
                    <option value="ph">pH</option>
                  </select>
                )}
              </div>

              {trends.waterSufficient ? (
                <ComparisonLineChart
                  data={trends.waterSeries}
                  xKey="date"
                  height={260}
                  lines={[
                    {
                      dataKey: waterParam,
                      name: `Water ${waterParam.toUpperCase()}`,
                      color: '#62BBD0',
                    },
                  ]}
                />
              ) : (
                <EmptyState
                  title="No Multi-Month Water Series"
                  description="Fewer than two dated water months are available for this District."
                />
              )}
            </Card>

            <Card className="space-y-4 lg:col-span-5">
              <div>
                <h2 className="text-base font-semibold text-[#E5EEF0]">
                  Water Yearly Comparison
                </h2>
                <p className="text-xs text-[#A8B8BE]">
                  Annual mean TDS (mg/L) across sampling years
                </p>
              </div>
              {trends.waterYearly?.length >= 2 ? (
                <PollutionBarChart
                  data={trends.waterYearly}
                  xKey="year"
                  height={260}
                  bars={[{ dataKey: 'tds', name: 'Mean TDS (mg/L)', color: '#159F91' }]}
                />
              ) : (
                <EmptyState
                  title="Single-Year Water Data"
                  description="Multiple sampling years are needed for yearly comparison."
                />
              )}
            </Card>
          </div>

          {/* Air Monthly + Yearly */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#E5EEF0]">
                  Air Quality Monthly Trend (CPCB/TNPCB)
                </h2>
                {trends.airSufficient && (
                  <select
                    value={airParam}
                    onChange={(e) => setAirParam(e.target.value)}
                    className="rounded-xl border border-[#A8B8BE]/25 bg-[#15232C] px-2.5 py-1.5 text-xs text-[#E5EEF0] focus:border-[#62BBD0] focus:outline-none"
                  >
                    <option value="pm25">PM2.5 (µg/m³)</option>
                    <option value="pm10">PM10 (µg/m³)</option>
                    <option value="no2">NO₂ (µg/m³)</option>
                    <option value="so2">SO₂ (µg/m³)</option>
                    <option value="cpcbAqi">CPCB AQI</option>
                  </select>
                )}
              </div>
              {trends.airSufficient ? (
                <ComparisonLineChart
                  data={trends.airSeries}
                  xKey="date"
                  height={240}
                  lines={[{ dataKey: airParam, name: `Air ${airParam.toUpperCase()}`, color: '#62BBD0' }]}
                />
              ) : (
                <EmptyState
                  title="No Air Monitoring Trend"
                  description="No CPCB/TNPCB station is located in this District."
                />
              )}
            </Card>

            <Card className="space-y-4 lg:col-span-5">
              <div>
                <h2 className="text-base font-semibold text-[#E5EEF0]">
                  Air Yearly Comparison
                </h2>
                <p className="text-xs text-[#A8B8BE]">Annual mean PM2.5 (µg/m³)</p>
              </div>
              {trends.airYearly?.length >= 2 ? (
                <PollutionBarChart
                  data={trends.airYearly}
                  xKey="year"
                  height={240}
                  bars={[{ dataKey: 'pm25', name: 'Mean PM2.5 (µg/m³)', color: '#62BBD0' }]}
                />
              ) : (
                <EmptyState
                  title="Insufficient Yearly Air Series"
                  description="At least 2 years of air data are needed for yearly comparison."
                />
              )}
            </Card>
          </div>

          {/* Soil Taluk Comparison */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#E5EEF0]">
                  Soil Comparison Across Taluks — {selectedTaluk?.district} District
                </h2>
                <p className="text-xs text-[#A8B8BE]">
                  SLUSI Soil Health Card mean levels across {trends.soilSeries.length} Taluk/Tehsil(s)
                </p>
              </div>
              {trends.soilSufficient && (
                <select
                  value={soilParam}
                  onChange={(e) => setSoilParam(e.target.value)}
                  className="rounded-xl border border-[#A8B8BE]/25 bg-[#15232C] px-3 py-1.5 text-xs text-[#E5EEF0] focus:border-[#62BBD0] focus:outline-none"
                >
                  <option value="oc">Organic Carbon (%)</option>
                  <option value="ph">Soil pH</option>
                  <option value="ec">EC (dS/m)</option>
                  <option value="nitrogen">Nitrogen (kg/ha)</option>
                  <option value="phosphorus">Phosphorus (kg/ha)</option>
                  <option value="potassium">Potassium (kg/ha)</option>
                </select>
              )}
            </div>
            {trends.soilSufficient ? (
              <PollutionBarChart
                data={trends.soilSeries}
                xKey="date"
                height={250}
                bars={[{ dataKey: soilParam, name: `Soil ${soilParam.toUpperCase()}`, color: '#159F91' }]}
              />
            ) : (
              <EmptyState
                title="No Multi-Taluk Soil Comparison"
                description="At least 2 Taluks with Soil Health Card plots are needed for comparison."
              />
            )}
          </Card>
        </>
      )}
    </div>
  );
}
