import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BrainCircuit,
  Database,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { Badge, Button, Card, PageHeader } from '../components/ui/index.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { useHealthCheck } from '../hooks/useHealthCheck.js';
import { fetchSystemStatus, formatApiError } from '../services/api.js';
import { formatTimestamp } from '../utils/formatters.js';

export default function SettingsPage() {
  const { user, providerStatus } = useAuth();
  const { status, data, error, refresh: refreshHealth } = useHealthCheck();

  const [sysStatus, setSysStatus] = useState(null);
  const [sysLoading, setSysLoading] = useState(true);
  const [sysError, setSysError] = useState('');

  const loadSystemStatus = useCallback(async () => {
    setSysLoading(true);
    setSysError('');
    try {
      const res = await fetchSystemStatus();
      setSysStatus(res);
    } catch (err) {
      setSysStatus(null);
      setSysError(
        formatApiError(err, 'Unable to load backend system diagnostics.'),
      );
    } finally {
      setSysLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSystemStatus();
  }, [loadSystemStatus]);

  const handleRecheckAll = () => {
    refreshHealth();
    loadSystemStatus();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform Diagnostics & Configuration"
        title="Settings"
        description="Inspect backend API connectivity, database storage engine, centralized dataset status, ML model availability, and OAuth configuration."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRecheckAll}
            disabled={status === 'checking' || sysLoading}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${status === 'checking' || sysLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Recheck Status
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Backend Server Status */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Server className="h-5 w-5 text-[#62BBD0]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#E5EEF0]">
                Backend API Server Status
              </h2>
            </div>
            <Badge
              tone={
                status === 'online'
                  ? 'emerald'
                  : status === 'offline'
                    ? 'rose'
                    : 'amber'
              }
            >
              {status === 'online'
                ? 'Online'
                : status === 'offline'
                  ? 'Offline'
                  : 'Checking'}
            </Badge>
          </div>
          <p className="text-xs text-[#A8B8BE]">
            Technical connectivity check against FastAPI{' '}
            <code className="rounded bg-[#223740] px-1.5 py-0.5 text-[#62BBD0]">
              GET /api/health
            </code>
            .
          </p>

          {status === 'online' && data ? (
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="tq-card-secondary rounded-xl p-3">
                <dt className="text-[#A8B8BE]">Status</dt>
                <dd className="mt-1 font-semibold text-[#93D4C0]">{data.status}</dd>
              </div>
              <div className="tq-card-secondary rounded-xl p-3">
                <dt className="text-[#A8B8BE]">Service</dt>
                <dd className="mt-1 font-medium text-[#E5EEF0]">{data.service}</dd>
              </div>
              <div className="tq-card-secondary rounded-xl p-3">
                <dt className="text-[#A8B8BE]">Version</dt>
                <dd className="mt-1 font-medium text-[#E5EEF0]">{data.version}</dd>
              </div>
              <div className="tq-card-secondary rounded-xl p-3">
                <dt className="text-[#A8B8BE]">Checked At</dt>
                <dd className="mt-1 font-medium text-[#E5EEF0]">
                  {formatTimestamp(data.timestamp)}
                </dd>
              </div>
            </dl>
          ) : status === 'offline' ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#C45D5D]/40 bg-[#C45D5D]/12 p-3 text-xs text-[#E6A3A3]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C45D5D]" aria-hidden="true" />
              <span>Could not reach FastAPI server: {error}</span>
            </div>
          ) : (
            <p className="text-xs text-[#E8CA94]">Checking backend server...</p>
          )}
        </Card>

        {/* Database & Datasets Status */}
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-[#159F91]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#E5EEF0]">
              Database &amp; Centralized Datasets
            </h2>
          </div>

          {sysError ? (
            <div
              role="alert"
              className="rounded-xl border border-[#C45D5D]/40 bg-[#C45D5D]/12 p-3 text-xs text-[#E6A3A3]"
            >
              {sysError}
            </div>
          ) : sysLoading && !sysStatus ? (
            <p className="text-xs text-[#A8B8BE]">Loading database diagnostics...</p>
          ) : sysStatus ? (
            <div className="space-y-3 text-xs">
              <div className="tq-card-secondary rounded-xl p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#E5EEF0]">Active Engine</span>
                  <Badge
                    tone={
                      sysStatus.database.productionPostgresConnected
                        ? 'emerald'
                        : 'amber'
                    }
                  >
                    {sysStatus.database.dialect.toUpperCase()}
                  </Badge>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#A8B8BE]">
                  {sysStatus.database.note}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="tq-card-secondary rounded-xl p-3">
                  <span className="text-[#A8B8BE]">Indexed Locations</span>
                  <p className="mt-1 text-lg font-bold text-[#E5EEF0] tabular-nums">
                    {sysStatus.database.locationCount}
                  </p>
                </div>
                <div className="tq-card-secondary rounded-xl p-3">
                  <span className="text-[#A8B8BE]">Real Raw / Processed Files</span>
                  <p className="mt-1 text-lg font-bold text-[#E8CA94] tabular-nums">
                    {sysStatus.datasets.rawFileCount} /{' '}
                    {sysStatus.datasets.processedFileCount}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-[#93D4C0]">
                Verified public records in DB (<code>public_verified</code>): Water{' '}
                <strong>{(sysStatus.database.verifiedWaterRecordCount ?? 0).toLocaleString()}</strong> · Soil{' '}
                <strong>{(sysStatus.database.verifiedSoilRecordCount ?? 0).toLocaleString()}</strong> · Air{' '}
                <strong>{(sysStatus.database.verifiedAirRecordCount ?? 0).toLocaleString()}</strong>
              </p>
              <p className="text-[11px] text-[#A8B8BE]">
                Isolated testing rows (<code>sample_testing</code>, excluded from production views): Water{' '}
                {sysStatus.database.waterMeasurementCount} · Soil{' '}
                {sysStatus.database.soilMeasurementCount} · Air{' '}
                {sysStatus.database.airMeasurementCount}
              </p>
            </div>
          ) : null}
        </Card>
      </div>

      {/* ML & Auth Status */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <BrainCircuit className="h-5 w-5 text-[#62BBD0]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#E5EEF0]">
              ML Model Registry
            </h2>
          </div>
          <div className="tq-card-secondary flex items-center justify-between rounded-xl p-3 text-xs">
            <span className="text-[#CBD8DC]">Trained Artifacts in models/</span>
            <Badge tone={sysStatus?.mlModels?.trainedModelAvailable ? 'emerald' : 'amber'}>
              {sysStatus?.mlModels?.trainedModelAvailable
                ? `${sysStatus.mlModels.trainedModelCount} Ready`
                : 'None Trained Yet'}
            </Badge>
          </div>
          <p className="text-xs text-[#A8B8BE]">
            Planned algorithms: Random Forest &amp; XGBoost. Training requires verified datasets in{' '}
            <code className="text-[#62BBD0]">datasets/processed/</code>.
          </p>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#159F91]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#E5EEF0]">
                Authentication Providers
              </h2>
            </div>
            <Link to="/login">
              <Button variant="secondary" size="sm">
                Sign-In Page
              </Button>
            </Link>
          </div>

          <div className="grid gap-2 text-xs sm:grid-cols-3">
            {[
              {
                label: 'Google',
                ok:
                  providerStatus.google.configured &&
                  Boolean(sysStatus?.authentication?.googleOAuthConfigured),
              },
              {
                label: 'Microsoft',
                ok:
                  providerStatus.microsoft.configured &&
                  Boolean(sysStatus?.authentication?.microsoftOAuthConfigured),
              },
              { label: 'Email', ok: false },
            ].map((p) => (
              <div
                key={p.label}
                className="tq-card-secondary flex items-center justify-between rounded-xl p-3"
              >
                <span className="font-semibold text-[#E5EEF0]">{p.label}</span>
                <Badge tone={p.ok ? 'emerald' : 'slate'}>
                  {p.ok ? 'Ready' : 'Pending'}
                </Badge>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#A8B8BE]">
            {user
              ? `Signed in: ${user.name} (${user.email})`
              : 'Configure OAuth client IDs in frontend/.env and client secrets in backend/.env to enable live sign-in.'}
          </p>
        </Card>
      </div>

      {/* Data Transparency & Provenance (moved cleanly out of sidebar) */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#E5EEF0]">
            Data Transparency &amp; Source Governance
          </h2>
          <Badge tone="teal">4-Tier Separation</Badge>
        </div>
        <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="tq-card-secondary rounded-xl p-3.5">
            <p className="font-semibold text-[#93D4C0]">1. Verified Measurements</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#A8B8BE]">
              Real public monitoring records (NWDP/CGWB groundwater &amp; CPCB surface water) stored unchanged in <code>datasets/raw/</code>.
            </p>
          </div>
          <div className="tq-card-secondary rounded-xl p-3.5">
            <p className="font-semibold text-[#62BBD0]">2. Calculated Indices</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#A8B8BE]">
              Rule-based evaluations using BIS IS 10500:2012 (water), CCME guidelines (soil), and CPCB NAQI (air).
            </p>
          </div>
          <div className="tq-card-secondary rounded-xl p-3.5">
            <p className="font-semibold text-[#CBD8DC]">3. ML Predictions</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#A8B8BE]">
              Random Forest &amp; XGBoost models trained strictly on verified real records with published test metrics.
            </p>
          </div>
          <div className="tq-card-secondary rounded-xl p-3.5">
            <p className="font-semibold text-[#E8CA94]">4. Demonstration Data</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#A8B8BE]">
              Synthetic sample records isolated in <code>datasets/sample/</code> — never mixed into or presented as real data.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
