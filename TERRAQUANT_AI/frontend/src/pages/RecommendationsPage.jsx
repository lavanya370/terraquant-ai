import { useState } from 'react';
import { Droplets, Layers, ShieldCheck, Wind } from 'lucide-react';
import LocationSelector from '../components/LocationSelector.jsx';
import {
  Badge,
  Card,
  EmptyState,
  LoadingState,
  PageHeader,
  RiskBadge,
} from '../components/ui/index.jsx';
import { useLocationContext } from '../hooks/useLocation.jsx';

export default function RecommendationsPage() {
  const { analysis, loading, error, selectedTaluk } = useLocationContext();
  const [mediumFilter, setMediumFilter] = useState('all');

  const allRecs = analysis?.recommendations || [];
  const visible =
    mediumFilter === 'all'
      ? allRecs
      : allRecs.filter((r) => r.medium === mediumFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Environmental Action Plan"
        title="Pollution Reduction Recommendations"
        description="Actionable solutions matched to measured pollutant levels and applicable environmental standards for your selected area."
        badge={<Badge tone="teal">{allRecs.length} Action(s)</Badge>}
      />

      <LocationSelector compact />

      {loading && <LoadingState label="Matching recommendations to Taluk findings..." />}
      {error && (
        <div role="alert" className="rounded-xl border border-[#C45D5D]/40 bg-[#C45D5D]/12 px-4 py-3 text-xs text-[#E6A3A3]">
          {error}
        </div>
      )}

      {!loading && analysis && (
        <>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: `All (${allRecs.length})`, icon: ShieldCheck },
              { id: 'water', label: 'Water', icon: Droplets },
              { id: 'soil', label: 'Soil', icon: Layers },
              { id: 'air', label: 'Air', icon: Wind },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMediumFilter(id)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                  mediumFilter === id
                    ? 'border-[#159F91] bg-[#159F91] text-[#E5EEF0]'
                    : 'border-[#A8B8BE]/20 bg-[#1B2B34] text-[#A8B8BE] hover:text-[#E5EEF0]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <EmptyState
              title={`No ${mediumFilter === 'all' ? '' : mediumFilter + ' '}exceedances flagged for ${selectedTaluk?.taluk || 'Selected Taluk'}`}
              description={
                analysis.datasetOrigin === 'none'
                  ? 'No environmental measurements are loaded for this Taluk yet, so recommendations cannot be generated without inventing findings.'
                  : 'All currently loaded parameters in this category are at or below reference thresholds.'
              }
            />
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {visible.map((rec) => (
                <Card key={rec.id} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge
                      tone={
                        rec.medium === 'water'
                          ? 'cyan'
                          : rec.medium === 'soil'
                            ? 'teal'
                            : 'slate'
                      }
                    >
                      {rec.medium.toUpperCase()} · {rec.parameter}
                    </Badge>
                    <RiskBadge level={rec.severity} />
                  </div>

                  <dl className="space-y-2.5 text-xs">
                    <div className="tq-card-secondary rounded-xl p-3">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#62BBD0]">
                        What is the issue?
                      </dt>
                      <dd className="mt-1 text-[#E5EEF0]">{rec.issue}</dd>
                    </div>
                    <div className="tq-card-secondary rounded-xl p-3">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#A8B8BE]">
                        Why is this needed?
                      </dt>
                      <dd className="mt-1 text-[#CBD8DC]">{rec.whyNeeded}</dd>
                    </div>
                    <div className="tq-card-secondary rounded-xl p-3">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#8ED6CE]">
                        What action should be taken?
                      </dt>
                      <dd className="mt-1 text-[#E5EEF0]">{rec.action}</dd>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#A8B8BE]/12 bg-[#15232C] p-3">
                        <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#A8B8BE]">
                          Who should take action?
                        </dt>
                        <dd className="mt-1 text-[#CBD8DC]">{rec.whoShouldAct}</dd>
                      </div>
                      <div className="rounded-xl border border-[#A8B8BE]/12 bg-[#15232C] p-3">
                        <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#A8B8BE]">
                          Expected benefit
                        </dt>
                        <dd className="mt-1 text-[#CBD8DC]">{rec.expectedBenefit}</dd>
                      </div>
                    </div>
                  </dl>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
