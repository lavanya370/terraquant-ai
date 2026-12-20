const STYLES = {
  online: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  offline: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  checking: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  neutral: 'border-slate-700 bg-slate-800/70 text-slate-300',
};

const DOT_STYLES = {
  online: 'bg-emerald-400',
  offline: 'bg-rose-400',
  checking: 'bg-amber-400 animate-pulse',
  neutral: 'bg-slate-400',
};

export default function StatusBadge({ variant = 'neutral', label }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${STYLES[variant] || STYLES.neutral}`}
    >
      <span
        className={`h-2 w-2 rounded-full ${DOT_STYLES[variant] || DOT_STYLES.neutral}`}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}
