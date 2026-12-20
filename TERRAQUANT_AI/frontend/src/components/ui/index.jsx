import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';
import { getRiskMeta } from '../../utils/formatters.js';

export function Card({ children, className = '', secondary = false }) {
  return (
    <section
      className={`${secondary ? 'tq-card-secondary' : 'tq-card'} rounded-2xl p-5 sm:p-6 ${className}`}
    >
      {children}
    </section>
  );
}

export function PageHeader({ eyebrow, title, description, actions, badge }) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-[#A8B8BE]/15 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          {eyebrow && (
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#62BBD0]">
              {eyebrow}
            </span>
          )}
          {badge}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#E5EEF0] sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="max-w-3xl text-sm leading-relaxed text-[#A8B8BE]">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
      )}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) {
  const variants = {
    primary:
      'bg-[#159F91] text-[#E5EEF0] font-semibold hover:bg-[#128B7F] border border-[#159F91]/40',
    secondary:
      'bg-[#223740] border border-[#A8B8BE]/22 text-[#E5EEF0] font-medium hover:border-[#62BBD0]/50 hover:bg-[#27404a]',
    ghost:
      'text-[#A8B8BE] hover:bg-[#223740] hover:text-[#E5EEF0]',
    danger:
      'border border-[#C45D5D]/40 bg-[#C45D5D]/14 text-[#E6A3A3] hover:bg-[#C45D5D]/22',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
    md: 'px-4 py-2 text-sm rounded-xl gap-2',
    lg: 'px-5 py-2.5 text-sm rounded-xl gap-2',
  };

  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center justify-center transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62BBD0] disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Badge({ children, tone = 'teal', className = '' }) {
  const tones = {
    cyan: 'border-[#62BBD0]/35 bg-[#62BBD0]/12 text-[#A7DCE8]',
    teal: 'border-[#159F91]/40 bg-[#159F91]/14 text-[#8ED6CE]',
    amber: 'border-[#C9923B]/40 bg-[#C9923B]/13 text-[#E8CA94]',
    rose: 'border-[#C45D5D]/40 bg-[#C45D5D]/14 text-[#E6A3A3]',
    emerald: 'border-[#2D9C7D]/40 bg-[#2D9C7D]/14 text-[#93D4C0]',
    slate: 'border-[#A8B8BE]/22 bg-[#223740] text-[#CBD7DC]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${tones[tone] || tones.slate} ${className}`}
    >
      {children}
    </span>
  );
}

export function RiskBadge({ level }) {
  const meta = getRiskMeta(level);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function DemoNotice({ title = 'Demonstration Data', message, compact = false }) {
  return (
    <div
      role="note"
      className={`flex items-start gap-3 rounded-xl border border-[#C9923B]/30 bg-[#C9923B]/10 text-[#E6D5B8] ${compact ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3 text-xs sm:text-sm'}`}
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C9923B]" aria-hidden="true" />
      <p className="leading-relaxed">
        <strong className="font-semibold text-[#E8CA94]">{title}:</strong>{' '}
        {message ||
          'Displayed records are clearly labelled synthetic placeholder values for UI development only — not real-world environmental measurements or verified predictions.'}
      </p>
    </div>
  );
}

export function MetricCard({ label, value, unit, sublabel, icon: Icon, accent = 'teal' }) {
  const accentMap = {
    teal: 'bg-[#159F91]/16 text-[#8ED6CE] ring-[#159F91]/30',
    cyan: 'bg-[#62BBD0]/14 text-[#9FD6E4] ring-[#62BBD0]/28',
    amber: 'bg-[#C9923B]/14 text-[#E8CA94] ring-[#C9923B]/30',
    rose: 'bg-[#C45D5D]/14 text-[#E6A3A3] ring-[#C45D5D]/30',
    emerald: 'bg-[#2D9C7D]/14 text-[#93D4C0] ring-[#2D9C7D]/30',
  };

  return (
    <div className="tq-card tq-card-hover rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A8B8BE]">
            {label}
          </p>
          <p className="mt-2 flex items-baseline gap-1.5 text-2xl font-bold tracking-tight text-[#E5EEF0] tabular-nums sm:text-3xl">
            <span>{value}</span>
            {unit && (
              <span className="text-xs font-medium text-[#A8B8BE]">{unit}</span>
            )}
          </p>
        </div>
        {Icon && (
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ${accentMap[accent] || accentMap.teal}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
      {sublabel && (
        <p className="mt-3 truncate text-xs text-[#A8B8BE]" title={sublabel}>
          {sublabel}
        </p>
      )}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#A8B8BE]/25 bg-[#15232C] px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#223740] text-[#A8B8BE]">
        <Inbox className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-[#E5EEF0]">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[#A8B8BE]">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = 'Loading environmental workspace...' }) {
  return (
    <div className="tq-card flex items-center justify-center gap-3 rounded-2xl px-6 py-10 text-sm text-[#A8B8BE]">
      <Loader2 className="h-4 w-4 animate-spin text-[#62BBD0]" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function DataTable({ caption, captionId, columns, rows, rowKey = 'id' }) {
  if (!rows || rows.length === 0) {
    return (
      <EmptyState
        title="No matching records"
        description="Adjust your location, region, or search filter, or upload a validated CSV dataset."
      />
    );
  }

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className="tq-table-wrapper rounded-xl border border-[#A8B8BE]/15 bg-[#15232C] focus-visible:outline-2 focus-visible:outline-[#62BBD0]"
    >
      <table className="tq-table text-left text-xs sm:text-sm">
        <caption id={captionId} className="sr-only">
          {caption}
        </caption>
        <thead className="bg-[#223740] text-[11px] font-semibold uppercase tracking-wider text-[#E5EEF0]">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`whitespace-nowrap border-b border-[#A8B8BE]/15 px-4 py-3 ${col.align === 'right' ? 'text-right' : 'text-left'}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#A8B8BE]/10">
          {rows.map((row) => (
            <tr
              key={row[rowKey]}
              className="transition hover:bg-[#159F91]/[0.08]"
            >
              {columns.map((col, idx) => {
                const content = col.render ? col.render(row) : row[col.key];
                if (idx === 0) {
                  return (
                    <th
                      key={col.key}
                      scope="row"
                      className="whitespace-nowrap bg-[#15232C] px-4 py-3 font-medium text-[#E5EEF0]"
                    >
                      {content}
                    </th>
                  );
                }
                return (
                  <td
                    key={col.key}
                    className={`whitespace-nowrap px-4 py-3 text-[#C8D4D8] ${col.numeric ? 'tabular-nums' : ''} ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                  >
                    {content}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
