'use client';

/** 리뷰에서 뽑은 손님 목소리 */
import { Badge, cn } from '@lite/ui';
import { useScene } from './motion';

const TOPICS = [['맛', 52, 3], ['친절', 31, 4], ['반찬', 22, 0], ['가격', 14, 2], ['대기', 2, 11]] as const;
const SAY = [
  ['ok', '칭찬', '된장찌개 · 계란말이 등 "집밥 같은 맛" 칭찬이 가장 많아요'],
  ['bad', '불만', '저녁 6~8시 대기 이야기가 2주째 늘고 있어요'],
  ['neutral', '해 볼 일', '저녁 피크에 홀 인력을 1명 더 두는 건 어떨까요?'],
] as const;
const TIMES = [500, 100000];

export function ReportDemo() {
  const { ref, step } = useScene(TIMES, 1);
  return (
    <div ref={ref} role="img" aria-label="최근 30일 리뷰를 AI가 칭찬, 불만, 해 볼 일로 정리하고 자주 나온 주제를 막대로 보여 주는 화면" className="in-window p-3 sm:p-4">
      <div aria-hidden className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="rounded-[20px] bg-block p-5 sm:p-8">
          <p className="text-lg">AI가 정리한 이번 기간</p>
          <ul className="mt-3">
            {SAY.map(([tone, k, t]) => (
              <li key={k} className="grid gap-2 border-t border-line py-4 first:border-0 sm:grid-cols-[88px_minmax(0,1fr)]">
                <span><Badge tone={tone} dot>{k}</Badge></span>
                <p className="text-base">{t}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[20px] bg-block p-5 sm:p-8">
          <p className="text-lg">자주 나온 주제</p>
          <p className="mt-1 flex gap-4 text-label font-normal text-ink-2">
            <span className="flex items-center gap-1"><i className="size-2 rounded-[2px] bg-info-mark" /> 좋았다</span>
            <span className="flex items-center gap-1"><i className="size-2 rounded-[2px] bg-bad-mark" /> 아쉬웠다</span>
          </p>
          <ul className="mt-5 flex flex-col gap-4 text-sm">
            {TOPICS.map(([k, g, b]) => (
              <li key={k} className="flex items-center gap-3">
                <span className="w-8 shrink-0 font-medium">{k}</span>
                <span className="flex h-3 flex-1 gap-[2px]">
                  <i className={cn('rounded-[4px] bg-info-mark transition-[width] duration-700')} style={{ width: step ? `${(g / 60) * 100}%` : 0 }} />
                  {b > 0 && <i className="rounded-[4px] bg-bad-mark transition-[width] duration-700" style={{ width: step ? `${(b / 60) * 100}%` : 0 }} />}
                </span>
                <span className="w-12 shrink-0 text-right text-label font-normal text-ink-2 tabular">{g} · {b}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
