'use client';

/** 배달앱 매출: 달력이 하루씩 채워지며 이번 달 합계가 올라간다. 모양은 앱의 매출 화면과 같다 */
import { CHANNELS, type ChannelKey } from '@lite/shared';
import { Badge, ChannelIcon, cn } from '@lite/ui';
import { useScene } from './motion';

// 1일이 화요일인 달의 25일치 (만원)
const DAYS = [72, 77, 82, 103, 120, 113, 70, 73, 79, 89, 95, 111, 105, 57, 60, 64, 69, 86, 100, 102, 63, 66, 71, 76, 98];
const LEAD = 2;
const HEAT = [6, 12, 19, 27, 36];
const lo = Math.min(...DAYS);
const hi = Math.max(...DAYS);
const heat = (v: number) => HEAT[Math.min(4, Math.floor(((v - lo) / (hi - lo)) * 5))];
const SPLIT: [ChannelKey, number][] = [['bm', 0.5], ['cpe', 0.38], ['ygy', 0.12]];
// 한 주씩 채워진다: 5일 → 12일 → 19일 → 25일
const SHOWN = [0, 5, 12, 19, 25];
const TIMES = [500, 700, 700, 700, 5200];

const won = (n: number) => Math.round(n).toLocaleString('ko-KR');

export function SalesDemo() {
  const { ref, step } = useScene(TIMES, 4);
  const n = SHOWN[step];
  const sum = DAYS.slice(0, n).reduce((a, b) => a + b, 0);
  return (
    <div ref={ref} role="img" aria-label="배달의민족, 쿠팡이츠, 요기요 매출이 달력에 날짜별로 채워지고 이번 달 합계와 배달앱별 비중이 보이는 화면" className="in-window p-3 sm:p-4">
      <div aria-hidden className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="rounded-[20px] bg-block p-5 sm:p-8">
          <p className="text-label text-ink-2">12월 매출</p>
          <p className="mt-1 flex items-baseline gap-1">
            <span className="text-4xl tracking-[-0.96px] tabular">{sum.toLocaleString('ko-KR')}</span>
            <span className="text-lg">만원</span>
          </p>
          <p className="mt-2 flex items-center gap-2 text-label font-normal text-ink-2"><Badge tone="ok" className="tabular">+4.2%</Badge> 지난달보다</p>
          <ul className="mt-6 flex flex-col gap-5">
            {SPLIT.map(([ch, r]) => (
              <li key={ch} className="flex items-center gap-3">
                <ChannelIcon channel={ch} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline justify-between gap-3 text-base">
                    {CHANNELS[ch].label}
                    <span className="font-semibold tabular">{Math.round(sum * r).toLocaleString('ko-KR')}만원</span>
                  </p>
                  <span className="mt-2 block h-2 overflow-hidden rounded-full bg-hover">
                    <span className="block h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${(sum / 2101) * (r / 0.5) * 100}%` }} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <dl className="mt-6 divide-y divide-line border-t border-line text-sm">
            {[['수수료 · 배달비', `−${won(sum * 0.218)}만원`], ['입금되는 돈', `${won(sum * 0.662)}만원`]].map(([k, v]) => (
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
            <p className="text-lg">날짜별 매출</p>
            <p className="flex items-center gap-1 text-xs text-ink-2">
              <span className="mr-1">적음</span>
              {HEAT.map((h) => <span key={h} className="h-3 w-4 rounded-[4px]" style={{ background: `color-mix(in srgb, var(--c-brand) ${h}%, var(--c-card))` }} />)}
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
