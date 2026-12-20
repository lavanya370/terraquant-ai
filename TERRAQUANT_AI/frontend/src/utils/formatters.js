export function formatTimestamp(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
}

export function formatNumber(value, decimals = 2) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return num.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Restrained environmental risk palette tailored for dark graphite surfaces.
 * Explicitly supports "Insufficient Data" so missing values are never masked.
 */
export function getRiskMeta(level) {
  const normalized = String(level || '').toLowerCase();
  if (normalized === 'insufficient data' || normalized === 'none' || !normalized) {
    return {
      label: 'Insufficient Data',
      color: '#6C808A',
      badge: 'border-[#A8B8BE]/30 bg-[#223740] text-[#CBD8DC]',
      dot: 'bg-[#8FA3AC]',
    };
  }
  if (normalized === 'critical') {
    return {
      label: 'Critical',
      color: '#C45D5D',
      badge: 'border-[#C45D5D]/40 bg-[#C45D5D]/14 text-[#E6A3A3]',
      dot: 'bg-[#C45D5D]',
    };
  }
  if (normalized === 'high') {
    return {
      label: 'High',
      color: '#C97A42',
      badge: 'border-[#C97A42]/40 bg-[#C97A42]/14 text-[#E8B894]',
      dot: 'bg-[#C97A42]',
    };
  }
  if (normalized === 'moderate') {
    return {
      label: 'Moderate',
      color: '#C9923B',
      badge: 'border-[#C9923B]/40 bg-[#C9923B]/14 text-[#E8CA94]',
      dot: 'bg-[#C9923B]',
    };
  }
  return {
    label: 'Low',
    color: '#2D9C7D',
    badge: 'border-[#2D9C7D]/40 bg-[#2D9C7D]/14 text-[#93D4C0]',
    dot: 'bg-[#2D9C7D]',
  };
}

export function average(values) {
  const nums = values.map(Number).filter(Number.isFinite);
  if (!nums.length) return 0;
  return nums.reduce((sum, v) => sum + v, 0) / nums.length;
}
