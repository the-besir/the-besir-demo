import type { ChannelKey, SalesDay, SalesRange, SalesSum } from '@lite/shared';

export const DOW = '일월화수목금토';
const p2 = (n: number) => String(n).padStart(2, '0');
export const ymdOf = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const dateOf = (s: string) => new Date(`${s}T12:00:00`);
export const addMonth = (ym: string, n: number) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
};
/** 그 달의 마지막 날 (1 ~ 31) */
export const lastDay = (ym: string) => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0).getDate();
/** '25일 (금)' */
export const dayName = (s: string) => `${Number(s.slice(8))}일 (${DOW[dateOf(s).getDay()]})`;
export const monthName = (ym: string) => `${Number(ym.slice(5))}월`;

/** 홀은 포스, 배달은 배달앱 전부 */
export type Side = 'hall' | 'delivery';
export const sideOf = (ch: ChannelKey): Side => (ch === 'pos' ? 'hall' : 'delivery');

/** 날짜 → 합계 */
export function byDate(days: SalesDay[]) {
  const m = new Map<string, number>();
  for (const d of days) m.set(d.date, (m.get(d.date) ?? 0) + d.amount);
  return m;
}
export const pct = (a: number, b: number) => (b > 0 ? (a / b - 1) * 100 : null);

/** 홀 · 배달로 나눈 합계 */
export function splitOf(r: SalesRange): Record<Side, SalesSum> {
  const zero = () => ({ orders: 0, amount: 0, fee: 0, deliveryCost: 0, settle: 0, cancelled: 0 });
  const out = { hall: zero(), delivery: zero() };
  for (const c of r.channels) for (const k of Object.keys(out.hall) as (keyof SalesSum)[]) out[sideOf(c.channel)][k] += c[k];
  return out;
}
