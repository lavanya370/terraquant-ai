import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BrainCircuit,
  CheckCircle2,
  Droplets,
  RotateCcw,
  Sparkles,
  Wind,
} from 'lucide-react';
import { PollutionBarChart } from '../components/charts/Charts.jsx';
import {
  Badge,
  Button,
  Card,
  LoadingState,
  PageHeader,
  RiskBadge,
} from '../components/ui/index.jsx';
import {
  fetchAirMlStatus,
  fetchMlStatus,
  formatApiError,
  predictAirPm25,
  predictGroundwaterTds,
} from '../services/api.js';

const WATER_FIELDS = [
  { key: 'ph', label: 'pH', unit: '0–14', defaultVal: '7.4' },
  { key: 'chloride_mg_l', label: 'Chloride (Cl⁻)', unit: 'mg/L', defaultVal: '185' },
  { key: 'sodium_mg_l', label: 'Sodium (Na⁺)', unit: 'mg/L', defaultVal: '112' },
  { key: 'sulphate_mg_l', label: 'Sulphate (SO₄²⁻)', unit: 'mg/L', defaultVal: '68' },
  { key: 'total_hardness_mg_l', label: 'Total Hardness', unit: 'mg/L', defaultVal: '240' },
  { key: 'nitrate_mg_l', label: 'Nitrate (NO₃⁻)', unit: 'mg/L', defaultVal: '28' },
  { key: 'fluoride_mg_l', label: 'Fluoride (F⁻)', unit: 'mg/L', defaultVal: '0.6' },
  { key: 'calcium_mg_l', label: 'Calcium (Ca²⁺)', unit: 'mg/L', defaultVal: '52' },
  { key: 'magnesium_mg_l', label: 'Magnesium (Mg²⁺)', unit: 'mg/L', defaultVal: '27' },
  { key: 'potassium_mg_l', label: 'Potassium (K⁺)', unit: 'mg/L', defaultVal: '8' },
];

const AIR_FIELDS = [
  { key: 'no2', label: 'NO₂', unit: 'µg/m³', defaultVal: '24' },
  { key: 'so2', label: 'SO₂', unit: 'µg/m³', defaultVal: '12' },
  { key: 'co', label: 'CO', unit: 'mg/m³', defaultVal: '0.65' },
  { key: 'o3', label: 'Ozone (O₃)', unit: 'µg/m³', defaultVal: '28' },
  { key: 'nh3', label: 'NH₃', unit: 'µg/m³', defaultVal: '18' },
  { key: 'at_c', label: 'Temperature', unit: '°C', defaultVal: '29.5' },
  { key: 'rh_pct', label: 'Humidity', unit: '%', defaultVal: '68' },
  { key: 'ws_ms', label: 'Wind Speed', unit: 'm/s', defaultVal: '1.8' },
  { key: 'bp_mmhg', label: 'Pressure', unit: 'mmHg', defaultVal: '1008' },
  { key: 'month', label: 'Month (1–12)', unit: '#', defaultVal: '11' },
];

const DEFAULT_WATER = Object.fromEntries(WATER_FIELDS.map((f) => [f.key, f.defaultVal]));
const DEFAULT_AIR = Object.fromEntries(AIR_FIELDS.map((f) => [f.key, f.defaultVal]));

export default function PredictionPage() {
  const [tab, setTab] = useState('water');
  const [waterStatus, setWaterStatus] = useState(null);
  const [airStatus, setAirStatus] = useState(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState('');

  const [waterInputs, setWaterInputs] = useState(DEFAULT_WATER);
  const [airInputs, setAirInputs] = useState(DEFAULT_AIR);
  const [predicting, setPredicting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([fetchMlStatus(), fetchAirMlStatus()])
      .then(([w, a]) => {
        if (!active) return;
        setWaterStatus(w);
        setAirStatus(a);
      })
      .catch((err) => {
        if (active) setStatusError(formatApiError(err, 'Unable to load ML model status.'));
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeStatus = tab === 'water' ? waterStatus : airStatus;
  const activeFields = tab === 'water' ? WATER_FIELDS : AIR_FIELDS;
  const activeInputs = tab === 'water' ? waterInputs : airInputs;
  const setActiveInputs = tab === 'water' ? setWaterInputs : setAirInputs;

  const handlePredict = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);

    const payload = {};
    for (const field of activeFields) {
      const raw = activeInputs[field.key];
      if (raw === '' || raw === null) {
        payload[field.key] = null;
        continue;
      }
      const num = Number(raw);
      if (!Number.isFinite(num)) {
        setError(`Enter a valid number for ${field.label}.`);
        return;
      }
      payload[field.key] = num;
    }
    if (tab === 'air') {
      const m = Math.max(1, Math.min(12, Math.round(payload.month ?? 6)));
      payload.month = m;
      payload.dayofyear = Math.min(365, (m - 1) * 30 + 15);
    }

    setPredicting(true);
    try {
      const res =
        tab === 'water'
          ? await predictGroundwaterTds(payload)
          : await predictAirPm25(payload);
      setResult(res);
    } catch (err) {
      setError(formatApiError(err, 'Prediction request failed.'));
    } finally {
      setPredicting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Validated ML Inference · Real Government Training Data"
        title="AI Pollution Risk Prediction"
        description="Run live predictions using validated Scikit-learn Random Forest and XGBoost models trained strictly on real Tamil Nadu NWDP groundwater and CPCB/TNPCB air quality records. Soil ML awaits verified dataset ingestion."
        badge={
          activeStatus?.trainedModelAvailable ? (
            <Badge tone="emerald">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              {activeStatus.modelName} Deployed
            </Badge>
          ) : (
            <Badge tone="amber">Model Not Yet Deployed</Badge>
          )
        }
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => { setTab('water'); setResult(null); setError(''); }}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
            tab === 'water'
              ? 'border-[#159F91] bg-[#159F91] text-[#E5EEF0]'
              : 'border-[#A8B8BE]/20 bg-[#1B2B34] text-[#A8B8BE] hover:text-[#E5EEF0]'
          }`}
        >
          <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
          Groundwater TDS (Random Forest)
        </button>
        <button
          type="button"
          onClick={() => { setTab('air'); setResult(null); setError(''); }}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
            tab === 'air'
              ? 'border-[#62BBD0] bg-[#62BBD0]/25 text-[#E5EEF0]'
              : 'border-[#A8B8BE]/20 bg-[#1B2B34] text-[#A8B8BE] hover:text-[#E5EEF0]'
          }`}
        >
          <Wind className="h-3.5 w-3.5" aria-hidden="true" />
          Ambient PM2.5 (XGBoost · CPCB)
        </button>
      </div>

      {statusLoading && <LoadingState label="Checking ML model registry..." />}

      {statusError && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-[#C45D5D]/40 bg-[#C45D5D]/12 px-4 py-3 text-xs text-[#E6A3A3]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C45D5D]" aria-hidden="true" />
          <span>{statusError}</span>
        </div>
      )}

      {activeStatus?.trainedModelAvailable && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#A8B8BE]">
              Verified Records Used
            </p>
            <p className="mt-1 text-2xl font-bold text-[#E5EEF0] tabular-nums">
              {activeStatus.totalRowsUsed.toLocaleString()}
            </p>
            <p className="text-[11px] text-[#A8B8BE]">
              {activeStatus.trainRows.toLocaleString()} train / {activeStatus.testRows.toLocaleString()} test
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#A8B8BE]">
              Test MAE ({activeStatus.modelName})
            </p>
            <p className="mt-1 text-2xl font-bold text-[#62BBD0] tabular-nums">
              {tab === 'water'
                ? activeStatus.selectedMetrics.mae_mg_l
                : activeStatus.selectedMetrics.mae_ug_m3}{' '}
              <span className="text-xs font-medium text-[#A8B8BE]">{activeStatus.unit}</span>
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#A8B8BE]">
              Test RMSE
            </p>
            <p className="mt-1 text-2xl font-bold text-[#E5EEF0] tabular-nums">
              {tab === 'water'
                ? activeStatus.selectedMetrics.rmse_mg_l
                : activeStatus.selectedMetrics.rmse_ug_m3}{' '}
              <span className="text-xs font-medium text-[#A8B8BE]">{activeStatus.unit}</span>
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#A8B8BE]">
              Held-Out Test R²
            </p>
            <p className="mt-1 text-2xl font-bold text-[#93D4C0] tabular-nums">
              {activeStatus.selectedMetrics.r2}
            </p>
            <p className="text-[11px] text-[#A8B8BE]">
              {tab === 'water' ? 'EC excluded (no leakage)' : 'Chronological future split'}
            </p>
          </Card>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <form onSubmit={handlePredict} className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#E5EEF0]">
                {tab === 'water' ? 'Groundwater Ion Inputs' : 'CPCB Gas & Weather Inputs'}
              </h2>
              <p className="mt-0.5 text-xs text-[#A8B8BE]">
                Leave optional values blank to apply the training-set median imputer.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {activeFields.map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={`ml-${tab}-${field.key}`}
                    className="mb-1 block text-xs font-medium text-[#E5EEF0]"
                  >
                    {field.label} ({field.unit})
                  </label>
                  <input
                    id={`ml-${tab}-${field.key}`}
                    type="number"
                    step="any"
                    value={activeInputs[field.key]}
                    onChange={(e) =>
                      setActiveInputs((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#A8B8BE]/25 bg-[#15232C] px-3 py-2 text-sm text-[#E5EEF0] tabular-nums focus:border-[#62BBD0] focus:outline-none"
                  />
                </div>
              ))}
            </div>

            {error && (
              <p role="alert" className="rounded-xl border border-[#C45D5D]/40 bg-[#C45D5D]/12 px-3 py-2 text-xs text-[#E6A3A3]">
                {error}
              </p>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <Button
                type="submit"
                variant="primary"
                className="flex-1"
                disabled={predicting || !activeStatus?.trainedModelAvailable}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {predicting
                  ? 'Predicting...'
                  : tab === 'water'
                    ? 'Predict Groundwater TDS'
                    : 'Predict Ambient PM2.5'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setActiveInputs(tab === 'water' ? DEFAULT_WATER : DEFAULT_AIR);
                  setResult(null);
                  setError('');
                }}
                aria-label="Reset inputs"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-6 lg:col-span-7">
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BrainCircuit className="h-5 w-5 text-[#62BBD0]" aria-hidden="true" />
                <h2 className="text-base font-semibold text-[#E5EEF0]">
                  Prediction Output
                </h2>
              </div>
              <Badge tone="teal">Live FastAPI Inference</Badge>
            </div>

            {result ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#159F91]/40 bg-[#159F91]/12 p-4">
                    <p className="text-[11px] uppercase tracking-wider text-[#8ED6CE]">
                      {tab === 'water' ? 'Predicted Groundwater TDS' : 'Predicted Ambient PM2.5'}
                    </p>
                    <p className="mt-1 text-3xl font-bold text-[#E5EEF0] tabular-nums">
                      {tab === 'water' ? result.predictedTdsMgL : result.predictedPm25UgM3}{' '}
                      <span className="text-sm font-medium text-[#A8B8BE]">
                        {result.unit}
                      </span>
                    </p>
                  </div>
                  <div className="tq-card-secondary rounded-xl p-4">
                    <p className="text-[11px] uppercase tracking-wider text-[#A8B8BE]">
                      {tab === 'water' ? 'BIS IS 10500:2012 Evaluation' : 'CPCB NAQI Category'}
                    </p>
                    <div className="mt-2">
                      <RiskBadge level={tab === 'water' ? result.bisStatus : result.riskStatus} />
                    </div>
                    <p className="mt-2 text-[11px] text-[#A8B8BE]">
                      {tab === 'water' ? result.bisNote : `CPCB Category: ${result.cpcbCategory}`}
                    </p>
                  </div>
                </div>
                <p className="rounded-xl border border-[#A8B8BE]/15 bg-[#15232C] p-3 text-[11px] leading-relaxed text-[#CBD8DC]">
                  <strong className="text-[#E5EEF0]">{result.predictionType}.</strong>{' '}
                  {result.disclaimer}
                </p>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-[#A8B8BE]/25 bg-[#15232C] px-5 py-10 text-center text-xs text-[#A8B8BE]">
                Enter inputs and click predict to run real-time{' '}
                {activeStatus?.modelName || 'ML'} inference via FastAPI.
              </p>
            )}
          </Card>

          {activeStatus?.featureImportances && (
            <Card className="space-y-3">
              <div>
                <h2 className="text-base font-semibold text-[#E5EEF0]">
                  Model Feature Importances ({activeStatus.modelName})
                </h2>
                <p className="text-xs text-[#A8B8BE]">
                  Source: {activeStatus.datasetSource} · {activeStatus.leakagePrevention}
                </p>
              </div>
              <PollutionBarChart
                data={activeStatus.featureImportances.slice(0, 7)}
                xKey="feature"
                height={230}
                bars={[
                  {
                    dataKey: 'importance',
                    name: 'Feature Importance',
                    color: tab === 'water' ? '#159F91' : '#62BBD0',
                  },
                ]}
              />
              <p className="text-[11px] text-[#A8B8BE]">
                Note: Soil ML remains <strong className="text-[#E8CA94]">Model Not Yet Deployed</strong> until verified government soil datasets are ingested.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
