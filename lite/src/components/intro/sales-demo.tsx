'use client';

/** 홀 · 배달 매출: 달력이 하루씩 채워지며 이번 달 합계가 올라간다. 모양은 앱의 매출 화면과 같다 */
import { CHANNELS, type ChannelKey } from '@lite/shared';
import { Badge, ChannelIcon, cn } from '@lite/ui';
import { useScene } from './motion';

// 1일이 화요일인 달의 25일치 (만원). 홀 2,522 + 배달 2,101 = 4,623
const HALL = [73, 79, 84, 105, 123, 116, 72, 75, 81, 93, 116, 136, 128, 79, 83, 89, 95, 119, 139, 140, 86, 90, 97, 104, 120];
const DELIVERY = [72, 77, 82, 103, 120, 113, 70, 73, 79, 89, 95, 111, 105, 57, 60, 64, 69, 86, 100, 102, 63, 66, 71, 76, 98];
export const DAYS = HALL.map((v, i) => v + DELIVERY[i]);
const add = (L: number[]) => L.reduce((a, b) => a + b, 0);
export const TOTAL = { hall: add(HALL), delivery: add(DELIVERY) };
export const LEAD = 2;
const HEAT = [6, 12, 19, 27, 36];
const lo = Math.min(...DAYS);
const hi = Math.max(...DAYS);
export const heat = (v: number) => HEAT[Math.min(4, Math.floor(((v - lo) / (hi - lo)) * 5))];
const SPLIT: [ChannelKey, number][] = [['bm', 0.5], ['cpe', 0.38], ['ygy', 0.12]];
// 한 주씩 채워진다: 5일 → 12일 → 19일 → 25일
const SHOWN = [0, 5, 12, 19, 25];
const TIMES = [500, 700, 700, 700, 5200];

const won = (n: number) => Math.round(n).toLocaleString('ko-KR');

/** 홀 · 배달 막대와 금액. 앱 매출 화면의 SidePair 와 같은 모양 */
export function SideSplit({ hall, delivery, small, className }: { hall: number; delivery: number; small?: boolean; className?: string }) {
  const p = Math.round((hall / (hall + delivery || 1)) * 100) || 55;
  return (
    <div className={className}>
      <span className={cn('flex gap-0.5', small ? 'h-2' : 'h-3')}>
        <span className="rounded-full bg-[var(--c-viz-1)]" style={{ width: `${p}%` }} />
        <span className="flex-1 rounded-full bg-[var(--c-viz-1-soft)]" />
      </span>
      <div className={cn('grid grid-cols-2', small ? 'mt-2 gap-2' : 'mt-4 gap-4')}>
        {([['홀', hall, 'bg-[var(--c-viz-1)]', p], ['배달', delivery, 'bg-[var(--c-viz-1-soft)]', 100 - p]] as const).map(([k, v, c, r]) => (
          <div key={k}>
            <p className={cn('flex items-center text-ink-2', small ? 'gap-1 text-xs' : 'gap-1.5 text-label')}>
              <span className={cn('rounded-[3px]', small ? 'size-2' : 'size-2.5', c)} />
              {k}
              {!small && <span className="ml-auto font-normal tabular">{r}%</span>}
            </p>
            <p className={cn('flex items-baseline gap-1 whitespace-nowrap', small ? 'text-sm font-semibold' : 'mt-1 text-2xl')}><span className="tabular">{won(v)}</span>{!small && <span className="text-sm">만원</span>}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SalesDemo() {
  const { ref, step } = useScene(TIMES, 4);
  const n = SHOWN[step];
  const hall = add(HALL.slice(0, n));
  const delivery = add(DELIVERY.slice(0, n));
  const sum = hall + delivery;
  return (
    <div ref={ref} role="img" aria-label="홀과 배달 매출이 달력에 날짜별로 채워지고, 이번 달 합계가 홀과 배달로 나뉘어 보이는 화면" className="in-window p-3 sm:p-4">
      <div aria-hidden className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="rounded-[20px] bg-block p-5 sm:p-8">
          <p className="text-label text-ink-2">12월 매출</p>
          <p className="mt-1 flex items-baseline gap-1">
            <span className="text-4xl tracking-[-0.96px] tabular">{sum.toLocaleString('ko-KR')}</span>
            <span className="text-lg">만원</span>
          </p>
          <p className="mt-2 flex items-center gap-2 text-label font-normal text-ink-2"><Badge tone="ok" className="tabular">+4.2%</Badge> 지난달보다</p>
          <SideSplit hall={hall} delivery={delivery} className="mt-6" />
          <ul className="mt-5 divide-y divide-line border-y border-line text-sm">
            {SPLIT.map(([ch, r]) => (
              <li key={ch} className="flex min-h-12 items-center gap-2">
                <ChannelIcon channel={ch} size={24} />
                {CHANNELS[ch].label}
                <span className="ml-auto text-base font-semibold tabular">{won(delivery * r)}만원</span>
              </li>
            ))}
          </ul>
          <dl className="divide-y divide-line text-sm">
            {[['수수료 · 배달비', `−${won(delivery * 0.218)}만원`], ['배달앱에서 입금되는 돈', `${won(delivery * 0.662)}만원`]].map(([k, v]) => (
              <div key={k} className="flex min-h-12 items-center justify-between gap-3">
                <dt className="text-ink-2">{k}</dt>
                <dd className="text-base font-semibold tabular">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-ink-2">배달의민족 · 쿠팡이츠 기준</p>
        </div>
        <div className="rounded-[20px] bg-block p-5 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <p className="text-lg whitespace-nowrap">날짜별 매출</p>
            <p className="flex items-center gap-1 text-xs whitespace-nowrap text-ink-2">
              <span className="mr-1">적음</span>
              {HEAT.map((h) => <span key={h} className="h-3 w-3 rounded-[4px] sm:w-4" style={{ background: `color-mix(in srgb, var(--c-brand) ${h}%, var(--c-card))` }} />)}
              <span className="ml-1">많음</span>
            </p>
          </div>
          <div role="group" className="mt-4 grid grid-cols-7 gap-1">
            {[...'일월화수목금토'].map((d) => <span key={d} className="pb-1 text-center text-xs text-ink-2">{d}</span>)}
            {Array.from({ length: LEAD }, (_, i) => <span key={`x${i}`} />)}
            {Array.from({ length: 31 }, (_, i) => {
              const v = i < n ? DAYS[i] : null;
              return (
                <span
                  key={i}
                  className={cn('flex h-12 flex-col items-center justify-center rounded-xl text-xs transition-colors duration-500 sm:h-14 sm:items-start sm:px-3', v == null && 'text-ink-off')}
                  style={{ background: v == null ? 'transparent' : `color-mix(in srgb, var(--c-brand) ${heat(v)}%, var(--c-card))` }}
                >
                  <span className={cn(v != null && 'text-ink-2')}>{i + 1}</span>
                  {v != null && <span className="font-semibold tabular sm:text-label sm:font-semibold">{v}<span className="hidden sm:inline">만</span></span>}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
