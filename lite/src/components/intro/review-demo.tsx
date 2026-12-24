'use client';

/** 리뷰 하나에 답글이 써지고, 다른 초안으로 바꿔 등록하는 장면 */
import { ChannelIcon, cn, PenSquare, Sparkles, Stars, Wand } from '@lite/ui';
import { useScene, useTyped } from './motion';
import { Btn, Done } from './parts';

const DRAFTS = [
  '연남동주민님, 이렇게 따뜻한 리뷰 정말 감사합니다! 반찬은 매일 아침 직접 만들고 있어요. 다음에 오시면 더 맛있게 준비해 둘게요 😊',
  '일주일에 두 번이나 와 주시다니 정말 든든해요. 오늘 저녁엔 새로 담근 열무김치가 나갑니다. 또 뵐게요!',
];
// 0 리뷰 도착 · 1 쓰는 중 · 2 초안 1 · 3 초안 2 로 바꿈 · 4 등록 누름 · 5 등록됨
const TIMES = [900, 2600, 1600, 2400, 500, 3600];

const LIST = [
  ['연남동주민', 5, '된장찌개가 진짜 집밥 맛이에요!'],
  ['맛집탐방러', 2, '주문하고 40분 넘게 기다렸어요.'],
  ['hyejin_k', 4, '제육볶음 불향이 좋아요.'],
  ['퇴근길한끼', 5, '혼밥하기 좋은 분위기!'],
] as const;

export function ReviewDemo() {
  const { ref, step } = useScene(TIMES, 5);
  const typed = useTyped(DRAFTS[0], step === 1, step === 2);
  const second = step >= 3;
  const done = step === 5;
  const text = second ? DRAFTS[1] : typed;
  return (
    <div ref={ref} role="img" aria-label="AI가 쓴 답글 초안 가운데 두 번째를 골라 네이버에 등록하는 화면" className="in-window p-3 sm:p-4">
      <div aria-hidden className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4">
        <ul className="hidden flex-col gap-2 md:flex">
          {LIST.map(([n, s, t], i) => (
            <li key={n} className={cn('rounded-2xl p-4', i ? 'bg-block' : 'bg-card ring-2 ring-ink ring-inset')}>
              <p className="flex items-center gap-2 text-label font-semibold">
                <ChannelIcon channel="naver" size={20} /> {n}
                <span className="ml-auto">{!i && done ? <Done>답했어요</Done> : <Stars value={s} size={14} />}</span>
              </p>
              <p className="mt-1 truncate text-sm text-ink-2">{t}</p>
            </li>
          ))}
        </ul>
        <div className="flex flex-col rounded-[20px] bg-block p-5 sm:p-8">
          <p className="flex flex-wrap items-center gap-2 text-base font-semibold">
            연남동주민 <Stars value={5} size={16} />
            <span className="text-label font-normal text-ink-2">네이버 · 7번째 방문</span>
          </p>
          <p className="mt-3 text-base font-normal">된장찌개가 진짜 집밥 맛이에요! 반찬도 매번 바뀌고 일주일에 두 번은 오는 것 같아요 ㅎㅎ</p>
          <div className="lt-tile mt-6 rounded-2xl p-4 sm:p-5">
            <div className="flex h-7 items-center justify-between">
              <p className="flex items-center gap-1 text-label font-semibold">
                <Sparkles className="size-4 text-brand-mark" /> {done ? '등록한 답글' : 'AI 답글'}
              </p>
              {step >= 2 && !done && (
                <span className="flex gap-1 text-label font-semibold tabular">
                  {[1, 2, 3].map((n) => (
                    <i key={n} className={cn('flex size-7 items-center justify-center rounded-lg not-italic', n === (second ? 2 : 1) ? 'bg-inverse text-inverse-ink' : 'text-ink-2')}>{n}</i>
                  ))}
                </span>
              )}
            </div>
            <div className="relative mt-2 text-base font-normal">
              <p className="invisible">{DRAFTS[0]}</p>
              <p key={String(second)} className={cn('absolute inset-0', step === 1 && 'in-caret', second && 'in-pop')}>{text}</p>
            </div>
            <div className="mt-5 flex h-10 items-center gap-2">
              {done ? (
                <Done>네이버에 등록했어요</Done>
              ) : (
                <>
                  <Btn tone={step < 2 ? 'off' : 'dark'} press={step === 4}>네이버에 등록</Btn>
                  <Btn><PenSquare className="size-5" /> 고치기</Btn>
                  <span className="ml-auto hidden items-center gap-1 text-label text-ink-2 sm:flex"><Wand className="size-4" /> 다르게 써줘</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
