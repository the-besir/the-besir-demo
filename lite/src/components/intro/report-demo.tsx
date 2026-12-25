'use client';

/** 리뷰에서 뽑은 손님 목소리 */
import { Badge, Sparkline } from '@lite/ui';
import { useScene } from './motion';

const TOPICS = [['맛', 52, 3], ['친절', 31, 4], ['반찬', 22, 0], ['가격', 14, 2], ['대기', 2, 11], ['누락', 0, 3]] as const;
const SAY = [
  ['ok', '칭찬', ['된장찌개가 집밥 같아요', '반찬이 매일 바뀌어요']],
  ['bad', '불만', ['저녁 대기가 길어졌어요', '배달 메뉴가 3번 빠졌어요']],
  ['neutral', '해 볼 일', ['저녁에 홀 직원 1명 더', '포장 전에 주문서 확인']],
] as const;
const TIMES = [500, 100000];

export function ReportDemo() {
  const { ref, step } = useScene(TIMES, 1);
  return (
    <div ref={ref} role="img" aria-label="최근 30일 리뷰를 더비서가 칭찬, 불만, 해 볼 일로 정리하고 자주 나온 주제를 막대로 보여 주는 화면" className="in-window p-3 sm:p-4">
      <div aria-hidden className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="rounded-[20px] bg-block p-5 sm:p-8">
          <p className="text-lg">더비서가 정리한 이번 기간</p>
          <ul className="mt-5 grid gap-6 sm:grid-cols-3">
            {SAY.map(([tone, k, list]) => (
              <li key={k}>
                <Badge tone={tone} dot>{k}</Badge>
                {list.map((t) => <p key={t} className="mt-3 text-base font-normal">{t}</p>)}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-end gap-6 border-t border-line pt-6">
            <div className="shrink-0">
              <p className="text-label text-ink-2">별점 추이</p>
              <p className="mt-1 flex items-baseline gap-2"><span className="text-3xl tabular">4.62</span><span className="text-label text-ok tabular">+0.27</span></p>
            </div>
            <Sparkline className="mb-1 min-w-0 flex-1" height={48} data={[4.36, 4.41, 4.47, 4.48, 4.45, 4.4, 4.38, 4.42, 4.51, 4.62]} />
          </div>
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
                  {g > 0 && <i className="rounded-[4px] bg-info-mark transition-[width] duration-700" style={{ width: step ? `${(g / 60) * 100}%` : 0 }} />}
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
