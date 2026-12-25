'use client';

/** 매출 화면의 조각들. 짜임은 깍두기 본사 매출 화면(큰 숫자 + 진하기로 보는 달력 + 막대 구성)을 따른다 */
import { ago, man, num, type SalesOrder, type SalesRange, type SalesSum } from '@lite/shared';
import { Badge, ChannelIcon, ChevronLeft, ChevronRight, cn, Moped, Skeleton, StoreIcon } from '@lite/ui';
import type { ReactNode } from 'react';
import { addMonth, dateOf, dayName, DOW, lastDay, monthName, type Side } from './lib';

/** 큰 금액. 단위는 작게 */
export function Won({ v, className }: { v: number | undefined; className?: string }) {
  const [, n, u] = /^([\d,-]+)(.*)$/.exec(v == null ? '-' : man(v)) ?? ['', '-', ''];
  return (
    <span className={cn('flex items-baseline gap-1', className ?? 'text-4xl tracking-[-0.96px]')}>
      <span className="tabular">{n}</span>
      <span className="text-lg tracking-normal">{u}</span>
    </span>
  );
}

export function Delta({ v, label }: { v: number | null; label: string }) {
  if (v == null) return null;
  const up = v >= 0;
  return (
    <p className="flex flex-wrap items-center gap-2 text-label font-normal text-ink-2">
      <Badge tone={up ? 'ok' : 'bad'} className="tabular">
        {up ? '+' : '−'}
        {Math.abs(v).toFixed(1)}%
      </Badge>
      {label}
    </p>
  );
}

export function Rows({ items, className }: { items: [label: string, value: ReactNode, sub?: ReactNode][]; className?: string }) {
  return (
    <dl className={cn('divide-y divide-line border-t border-line text-sm', className)}>
      {items.map(([k, v, s]) => (
        <div key={k} className="flex min-h-11 items-center justify-between gap-3">
          <dt className="text-ink-2">{k}</dt>
          <dd className="flex items-baseline gap-2">
            {s && <span className="text-label font-normal text-ink-2">{s}</span>}
            <span className="text-base font-semibold tabular">{v}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function MonthStepper({ ym, max, onChange }: { ym: string; max: string; onChange: (v: string) => void }) {
  const btn = 'flex size-10 items-center justify-center rounded-xl text-ink hover:bg-hover disabled:text-ink-off disabled:hover:bg-transparent';
  return (
    <div className="inline-flex h-10 items-center rounded-xl bg-muted">
      <button type="button" className={btn} aria-label="지난달" onClick={() => onChange(addMonth(ym, -1))}>
        <ChevronLeft className="size-5" />
      </button>
      <span className="min-w-24 text-center text-sm font-medium tabular">
        {ym.slice(0, 4)}년 {monthName(ym)}
      </span>
      <button type="button" className={btn} aria-label="다음 달" disabled={ym >= max} onClick={() => onChange(addMonth(ym, 1))}>
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}

const HEAT = [6, 12, 19, 27, 36];
const heat = (i: number) => `color-mix(in srgb, var(--c-brand) ${HEAT[i]}%, var(--c-tile-on))`;

/** 한 달 달력. 매출이 많은 날일수록 진하다 */
export function Calendar({ ym, amounts, today, picked, onPick }: { ym: string; amounts: Map<string, number>; today: string; picked: string; onPick: (d: string) => void }) {
  const n = lastDay(ym);
  const lead = dateOf(`${ym}-01`).getDay();
  const full = [...amounts].filter(([d]) => d !== today).map(([, v]) => v);
  const lo = Math.min(...full);
  const hi = Math.max(...full);
  const level = (v: number) => (hi > lo ? Math.min(4, Math.floor(((v - lo) / (hi - lo)) * 5)) : 2);
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg">날짜별 매출</h2>
        <p className="flex items-center gap-1 text-xs text-ink-2" aria-hidden>
          <span className="mr-1">적음</span>
          {HEAT.map((_, i) => (
            <span key={i} className="h-3 w-4 rounded-[4px]" style={{ background: heat(i) }} />
          ))}
          <span className="ml-1">많음</span>
        </p>
      </div>
      <div role="group" aria-label="날짜별 매출" className="mt-4 grid grid-cols-7 gap-1">
        {[...DOW].map((d) => (
          <span key={d} className="pb-1 text-center text-xs text-ink-2">{d}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}
        {Array.from({ length: n }, (_, i) => {
          const d = `${ym}-${String(i + 1).padStart(2, '0')}`;
          const v = amounts.get(d);
          const isToday = d === today;
          const on = d === picked;
          return (
            <button
              key={d}
              type="button"
              disabled={v == null}
              aria-pressed={on}
              aria-label={v == null ? dayName(d) : `${dayName(d)} ${man(v)}`}
              onClick={() => onPick(d)}
              className={cn('flex h-14 min-w-0 flex-col items-center justify-center rounded-xl text-xs transition-shadow lg:items-start lg:px-3', on ? 'ring-2 ring-ink ring-inset' : v != null && 'hover:ring-1 hover:ring-ink-3 hover:ring-inset')}
              style={{ background: v == null ? 'transparent' : isToday ? 'var(--c-tile-on)' : heat(level(v)) }}
            >
              <span className={cn(v == null ? 'text-ink-off' : isToday ? 'font-semibold text-brand-ink' : 'text-ink-2')}>{isToday ? '오늘' : i + 1}</span>
              {v != null && (
                <span className="font-semibold whitespace-nowrap text-ink tabular lg:text-label lg:font-semibold">
                  {Math.round(v / 10_000)}
                  <span className="hidden lg:inline">만</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-right text-xs text-ink-2 lg:hidden">단위: 만원</p>
    </div>
  );
}

const SIDE: Record<Side, { label: string; color: string; Icon: typeof StoreIcon }> = {
  hall: { label: '홀', color: 'var(--c-viz-1)', Icon: StoreIcon },
  delivery: { label: '배달', color: 'var(--c-viz-1-soft)', Icon: Moped },
};
export type Sides = Record<Side, SalesSum>;

/** 홀 · 배달 막대 하나 */
export function SideBar({ sides, className }: { sides: Sides; className?: string }) {
  const total = sides.hall.amount + sides.delivery.amount || 1;
  return (
    <span aria-hidden className={cn('flex h-3 gap-0.5', className)}>
      <span className="rounded-full transition-[width] duration-300" style={{ width: `${(sides.hall.amount / total) * 100}%`, background: SIDE.hall.color }} />
      <span className="flex-1 rounded-full" style={{ background: SIDE.delivery.color }} />
    </span>
  );
}

/** 홀과 배달을 같은 크기로 나란히 */
export function SidePair({ sides, className }: { sides: Sides; className?: string }) {
  const total = sides.hall.amount + sides.delivery.amount || 1;
  return (
    <div className={className}>
      <SideBar sides={sides} />
      <dl className="mt-4 grid grid-cols-2 gap-4">
        {(['hall', 'delivery'] as Side[]).map((k) => {
          const { label, color } = SIDE[k];
          return (
            <div key={k}>
              <dt className="flex items-center gap-1.5 text-label text-ink-2">
                <span className="size-2.5 rounded-[3px]" style={{ background: color }} />
                {label}
                <span className="ml-auto font-normal tabular">{Math.round((sides[k].amount / total) * 100)}%</span>
              </dt>
              <dd className="mt-1"><Won v={sides[k].amount} className="text-2xl [&>span:last-child]:text-sm" /></dd>
              <dd className="mt-0.5 text-label font-normal text-ink-2 tabular">{num(sides[k].orders)}건</dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

/** 홀 · 배달 · 배달앱을 한 묶음으로 */
export function Places({ data }: { data: SalesRange }) {
  const total = data.total.amount || 1;
  const hall = data.channels.find((c) => c.channel === 'pos');
  const apps = data.channels.filter((c) => c.channel !== 'pos');
  const sum = (k: 'amount' | 'orders') => apps.reduce((s, c) => s + c[k], 0);
  const row = (icon: ReactNode, label: string, orders: number, amount: number, color: string) => (
    <div className="flex items-center gap-3">
      {icon}
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-base font-medium">{label} <span className="text-label font-normal text-ink-2 tabular">{num(orders)}건</span></span>
          <span className="flex items-baseline gap-2">
            <span className="text-base font-semibold tabular">{man(amount)}</span>
            <span className="w-8 text-right text-label font-normal text-ink-2 tabular">{Math.round((amount / total) * 100)}%</span>
          </span>
        </p>
        <span className="mt-2 block h-2 overflow-hidden rounded-full bg-muted">
          <span className="block h-full rounded-full transition-[width] duration-300" style={{ width: `${(amount / total) * 100}%`, background: color }} />
        </span>
      </div>
    </div>
  );
  const tile = (Icon: typeof StoreIcon) => <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink"><Icon className="size-5" /></span>;
  return (
    <div className="flex flex-col gap-5">
      {hall && row(tile(StoreIcon), '홀', hall.orders, hall.amount, SIDE.hall.color)}
      {row(tile(Moped), '배달', sum('orders'), sum('amount'), SIDE.delivery.color)}
      <ul className="ml-[52px] divide-y divide-line border-t border-line">
        {apps.map((c) => (
          <li key={c.channel} className="flex min-h-12 items-center gap-2 text-sm">
            <ChannelIcon channel={c.channel} size={24} />
            <span className="font-medium">{c.label}</span>
            <span className="text-label font-normal text-ink-2 tabular">{num(c.orders)}건</span>
            <span className="ml-auto font-semibold tabular">{man(c.amount)}</span>
            <span className="w-8 text-right text-label font-normal text-ink-2 tabular">{Math.round((c.amount / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 배달앱별 막대 */
export function ChannelBars({ items }: { items: (SalesSum & { channel: SalesRange['channels'][number]['channel']; label: string })[] }) {
  const max = Math.max(1, ...items.map((c) => c.amount));
  const total = items.reduce((s, c) => s + c.amount, 0) || 1;
  return (
    <ul className="flex flex-col gap-5">
      {items.map((c) => (
        <li key={c.channel} className="flex items-center gap-3">
          <ChannelIcon channel={c.channel} size={40} />
          <div className="min-w-0 flex-1">
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-base font-medium">{c.label} <span className="text-label font-normal text-ink-2 tabular">{num(c.orders)}건</span></span>
              <span className="flex items-baseline gap-2">
                <span className="text-base font-semibold tabular">{man(c.amount)}</span>
                <span className="w-8 text-right text-label font-normal text-ink-2 tabular">{Math.round((c.amount / total) * 100)}%</span>
              </span>
            </p>
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-muted">
              <span className="block h-full rounded-full bg-[var(--c-viz-1)] transition-[width] duration-300" style={{ width: `${(c.amount / max) * 100}%` }} />
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function MenuRank({ menus }: { menus: SalesRange['menus'] }) {
  return (
    <ol className="divide-y divide-line">
      {menus.map((m, i) => (
        <li key={m.name} className="flex min-h-12 items-center gap-3">
          <span className={cn('w-4 text-label font-semibold tabular', i === 0 ? 'text-brand-ink' : 'text-ink-2')}>{i + 1}</span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{m.name}</span>
          <span className="text-sm font-semibold tabular">{num(m.qty)}개</span>
        </li>
      ))}
    </ol>
  );
}

/** 결제 금액에서 수수료 · 배달비를 빼고 들어오는 돈 */
export function Settle({ data }: { data: SalesRange }) {
  const paid = data.channels.filter((c) => c.settle > 0);
  const none = data.channels.filter((c) => c.settle === 0 && c.channel !== 'pos');
  const t = paid.reduce((s, c) => ({ amount: s.amount + c.amount, fee: s.fee + c.fee, deliveryCost: s.deliveryCost + c.deliveryCost, settle: s.settle + c.settle }), { amount: 0, fee: 0, deliveryCost: 0, settle: 0 });
  if (!paid.length) return <p className="text-sm text-ink-2">연결한 배달앱이 정산 내역을 주지 않아요.</p>;
  return (
    <div>
      <Won v={t.settle} className="text-3xl" />
      <Rows
        className="mt-4"
        items={[
          ['결제 금액', man(t.amount)],
          ['수수료', `−${man(t.fee)}`],
          ['배달비', `−${man(t.deliveryCost)}`],
        ]}
      />
      <p className="mt-3 text-xs text-pretty text-ink-2">
        {paid.map((c) => c.label).join(' · ')} 기준이에요.
        {none.length > 0 && ` ${none.map((c) => c.label).join(' · ')} 정산은 가져올 수 없어요.`}
      </p>
    </div>
  );
}

/** 주문 목록. now 면 몇 분 전, 아니면 시각 */
export function Orders({ list, now }: { list: SalesOrder[] | undefined; now?: boolean }) {
  if (!list) return <Skeleton className="my-3 h-48" />;
  return (
    <ul className="divide-y divide-line">
      {list.map((o) => (
        <li key={o.id} className="flex min-h-14 items-center gap-3 py-2">
          {o.service === 'hall' ? <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink"><StoreIcon className="size-4" /></span> : <ChannelIcon channel={o.channel} size={24} />}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{o.items.map((i) => (i.qty > 1 ? `${i.name} ${i.qty}` : i.name)).join(', ')}</span>
            <span className="block text-xs text-ink-2">
              {now ? ago(o.orderedAt) : new Date(o.orderedAt).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })} · {{ delivery: '배달', takeout: '포장', hall: '홀' }[o.service]}
            </span>
          </span>
          <span className="text-sm font-semibold tabular">{num(o.payAmount)}원</span>
        </li>
      ))}
    </ul>
  );
}
