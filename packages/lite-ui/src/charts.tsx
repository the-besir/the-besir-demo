'use client';

/**
 * 작은 SVG 차트. 규칙(dataviz): 한 축, 얇은 마크(선 2px · 막대 끝 4px 둥글게),
 * 옅은 격자, 값 글자는 본문 색, 마우스를 올리면 값 표시. 한 계열이면 범례 없음.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { cn } from './primitives';

/* ───────── 스파크라인 (스탯 타일용, 상호작용 없음) ───────── */

export function Sparkline({ data, className, height = 32 }: { data: (number | null)[]; className?: string; height?: number }) {
  const w = 100;
  const vals = data.filter((v): v is number => v != null);
  if (vals.length < 2) return <div className={className} style={{ height }} />;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const step = w / (data.length - 1);
  let d = '';
  data.forEach((v, i) => {
    if (v == null) return;
    const x = i * step;
    const y = height - 3 - ((v - min) / span) * (height - 6);
    d += `${d ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const lastIdx = data.length - 1 - [...data].reverse().findIndex((v) => v != null);
  const lv = data[lastIdx] as number;
  const ly = height - 3 - ((lv - min) / span) * (height - 6);
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className={cn('w-full overflow-visible', className)} style={{ height }} aria-hidden>
      <path d={d} fill="none" stroke="var(--c-viz-1-soft)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
      {/* 길이 0 선 + 둥근 끝: 그림이 가로로 늘어나도 점이 동그랗다 */}
      <path d={`M${(lastIdx * step).toFixed(1)},${ly.toFixed(1)}h0`} stroke="var(--c-viz-1)" strokeWidth={6} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/* ───────── 스탯 타일 ───────── */

export function StatTile({
  label,
  value,
  unit,
  delta,
  deltaLabel,
  deltaUnit = '',
  goodWhenUp = true,
  trend,
  icon,
  className,
  onClick,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  delta?: number | null;
  deltaLabel?: string;
  deltaUnit?: string;
  goodWhenUp?: boolean;
  trend?: (number | null)[];
  icon?: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const good = delta == null || delta === 0 ? null : delta > 0 === goodWhenUp;
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp onClick={onClick} className={cn('flex min-w-0 flex-col rounded-2xl bg-block p-4 text-left lg:p-5', onClick && 'transition-colors hover:bg-muted', className)}>
      <div className="flex items-center gap-1 text-label text-ink-2">
        {icon}
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="text-2xl text-ink tabular lg:text-3xl">{value}</span>
        {unit && <span className="text-sm font-medium text-ink-2">{unit}</span>}
      </div>
      {delta != null && (
        <div className="mt-1 flex flex-wrap gap-x-1 text-xs">
          <span className={cn('font-medium tabular', good == null ? 'text-ink-2' : good ? 'text-ok' : 'text-bad')}>
            {delta > 0 ? '+' : delta < 0 ? '−' : ''}
            {Math.abs(delta).toLocaleString('ko-KR', { maximumFractionDigits: 2 })}{deltaUnit}
          </span>
          {deltaLabel && <span className="text-ink-2">{deltaLabel}</span>}
        </div>
      )}
      {trend && (
        <div className="mt-auto pt-4">
          <Sparkline data={trend} height={28} />
        </div>
      )}
    </Comp>
  );
}

/* ───────── 막대 (날짜별 건수 등) ───────── */

export function BarChart({
  data,
  height = 160,
  format = (v: number) => v.toLocaleString('ko-KR'),
  highlightLast = true,
  className,
}: {
  data: { label: string; value: number; sub?: string }[];
  height?: number;
  format?: (v: number) => string;
  highlightLast?: boolean;
  className?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  return (
    <div className={cn('relative', className)}>
      <div className="relative flex" style={{ height }}>
        {/* 격자 */}
        <div className="pointer-events-none absolute inset-0">
          {ticks.map((t) => (
            <div key={t} className="absolute right-10 left-0 border-t border-[var(--c-viz-grid)]" style={{ bottom: `${(t / top) * 100}%` }}>
              <span className="absolute -top-2 -right-10 text-xs leading-4 text-ink-2 tabular">{format(t)}</span>
            </div>
          ))}
        </div>
        <div className="relative flex flex-1 items-end gap-1 pr-10">
          {data.map((d, i) => {
            const isLast = highlightLast && i === data.length - 1;
            return (
              <div
                key={d.label + i}
                className="group relative flex h-full flex-1 items-end justify-center"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onClick={() => setHover(i)}
              >
                <div
                  className="w-full max-w-8 rounded-t-[4px] transition-[filter]"
                  style={{
                    height: `${(d.value / top) * 100}%`,
                    minHeight: d.value > 0 ? 2 : 0,
                    background: isLast || hover === i ? 'var(--c-viz-1)' : 'var(--c-viz-1-soft)',
                  }}
                />
                {hover === i && (
                  <div className="pointer-events-none absolute bottom-full z-10 mb-1 rounded-lg bg-inverse px-2 py-1 text-xs font-medium whitespace-nowrap text-inverse-ink shadow-pop">
                    {d.sub ?? d.label} · {format(d.value)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex gap-1 pr-10">
        {data.map((d, i) => {
          // 막대가 많으면 라벨은 몇 개만 (마지막은 늘 보이게)
          const every = Math.ceil(data.length / 7);
          const show = (data.length - 1 - i) % every === 0;
          return (
            <div key={i} className="flex-1 overflow-visible flex justify-center text-xs whitespace-nowrap text-ink-2">
              {show ? d.label : ""}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ───────── 선 (별점 · 팔로워 추이) ───────── */

export function LineChart({
  data,
  height = 160,
  format = (v: number) => v.toLocaleString('ko-KR'),
  domain,
  className,
}: {
  data: { label: string; value: number | null }[];
  height?: number;
  format?: (v: number) => string;
  domain?: [number, number];
  className?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 600;
  const vals = data.map((d) => d.value).filter((v): v is number => v != null);
  const key = vals.join(',');
  const [lo, hi] = useMemo(() => {
    if (domain) return domain;
    if (!vals.length) return [0, 1];
    const mn = Math.min(...vals);
    const mx = Math.max(...vals);
    // 값이 다 같으면(예: 0) 0 을 바닥으로 두고 위로만 여백
    if (mx === mn) return mn >= 0 ? [0, mx > 0 ? mx * 1.3 : 1] : [mn * 1.3, 0];
    const pad = (mx - mn) * 0.15;
    return [mn - pad, mx + pad];
  }, [domain, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const x = (i: number) => (data.length <= 1 ? W / 2 : (i / (data.length - 1)) * W);
  const y = (v: number) => height - 8 - ((v - lo) / (hi - lo || 1)) * (height - 16);
  let d = '';
  data.forEach((p, i) => {
    if (p.value == null) {
      d += ' ';
      return;
    }
    d += `${d.trim() && !d.endsWith(' ') ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`;
  });
  const whole = vals.every((v) => Number.isInteger(v));
  const grid = [0.2, 0.5, 0.8].map((k) => lo + (hi - lo) * k).map((g) => (whole ? Math.round(g) : g));
  const h = hover != null ? data[hover] : null;
  return (
    <div className={cn('relative pr-14', className)}>
      <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${height}`}
        preserveAspectRatio="none"
        className="w-full touch-none overflow-visible"
        style={{ height }}
        onMouseLeave={() => setHover(null)}
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const i = Math.round(((e.clientX - r.left) / r.width) * (data.length - 1));
          setHover(Math.max(0, Math.min(data.length - 1, i)));
        }}
      >
        {grid.map((g) => (
          <line key={g} x1={0} x2={W} y1={y(g)} y2={y(g)} stroke="var(--c-viz-grid)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}
        <path d={d} fill="none" stroke="var(--c-viz-1)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
        {hover != null && h?.value != null && (
          <line x1={x(hover)} x2={x(hover)} y1={0} y2={height} stroke="var(--c-line-strong)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      {/* 세로축 값 (격자선 오른쪽 끝) */}
      {vals.some((v) => v !== 0) && grid.map((g) => (
        <span key={g} className="pointer-events-none absolute -right-14 -translate-y-1/2 text-xs text-ink-2 tabular" style={{ top: y(g) }}>
          {format(g)}
        </span>
      ))}
      {/* 점은 HTML 로 (SVG 가 가로로 늘어나도 동그랗게) */}
      {hover != null && h?.value != null && (
        <span
          className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-[var(--c-viz-1)]"
          style={{ left: `${(x(hover) / W) * 100}%`, top: y(h.value) }}
        />
      )}
      {hover != null && h && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg bg-inverse px-2 py-1 text-xs font-medium whitespace-nowrap text-inverse-ink shadow-pop"
          style={{ left: `${(x(hover) / W) * 100}%` }}
        >
          {h.label} · {h.value == null ? '없음' : format(h.value)}
        </div>
      )}
      </div>
      <div className="mt-2 flex justify-between text-xs text-ink-2">
        <span>{data[0]?.label}</span>
        <span>{data[Math.floor(data.length / 2)]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  );
}

/* ───────── 나눠진 막대 (감정 비율) ───────── */

export function SegmentBar({
  parts,
  className,
  height = 8,
}: {
  parts: { key: string; label: string; value: number; color: string }[];
  className?: string;
  height?: number;
}) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div className={className}>
      <div className="flex w-full gap-[2px] overflow-hidden rounded-full" style={{ height }}>
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <div key={p.key} title={`${p.label} ${p.value}`} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />
          ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        {parts.map((p) => (
          <span key={p.key} className="inline-flex items-center gap-1 text-label text-ink-2">
            <span className="size-2 rounded-[2px]" style={{ background: p.color }} />
            {p.label}
            <span className="font-medium text-ink tabular">{Math.round((p.value / total) * 100)}%</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function niceTicks(max: number): number[] {
  const raw = max / 3;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = Math.max(1, [1, 2, 3, 4, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw);
  return [step, step * 2, step * 3];
}
