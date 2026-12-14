export function formatCurrencyDelta(val, decimals = 2) {
  const num = Number(val) || 0;
  const abs = Math.abs(num).toFixed(decimals);
  if (num > 0) return `+$${abs}`;
  if (num < 0) return `-$${abs}`;
  return `$${abs}`;
}

export function formatPercentDelta(val, decimals = 2, alreadyPct = false) {
  const num = alreadyPct ? Number(val) || 0 : (Number(val) || 0) * 100;
  const abs = Math.abs(num).toFixed(decimals);
  if (num > 0) return `+${abs}%`;
  if (num < 0) return `-${abs}%`;
  return `${abs}%`;
}

export function deltaColorClass(val) {
  const num = Number(val) || 0;
  if (num > 0) return "text-emerald-400";
  if (num < 0) return "text-rose-400";
  return "text-neutral-300";
}
