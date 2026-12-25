import { PercentileMetric } from '../api/stats';

export const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

export const formatMetric = (m: PercentileMetric, n: number) =>
  m.id === 'availability' ? `${Math.round(n * 100)}%` : Number.isInteger(n) ? String(n) : n.toFixed(2);
