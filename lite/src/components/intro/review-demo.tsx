'use client';

/** 리뷰함에서 답글이 써지고, 다른 초안으로 바꿔 등록하는 장면. 모양은 앱의 리뷰함(바로 답하기)과 같다 */
import { Badge, ChannelIcon, CheckCheck, cn, PenSquare, Sparkles, Stars, Wand } from '@lite/ui';
import { useScene, useTyped } from './motion';
import { Btn, Done } from './parts';

const DRAFTS = [
  '연남동주민님, 이렇게 따뜻한 리뷰 정말 감사합니다! 반찬은 매일 아침 직접 만들고 있어요. 다음에 오시면 더 맛있게 준비해 둘게요 😊',
  '일주일에 두 번이나 와 주시다니 정말 든든해요. 오늘 저녁엔 새로 담근 열무김치가 나갑니다. 또 뵐게요!',
];
// 0 리뷰 도착 · 1 쓰는 중 · 2 초안 1 · 3 초안 2 로 바꿈 · 4 등록 누름 · 5 등록됨
const TIMES = [900, 2600, 1600, 2400, 500, 3600];
const CHANNEL = [['naver', '네이버', 5], ['bm', '배민', 1], ['cpe', '쿠팡이츠', 1], ['ygy', '요기요', 1]] as const;

export function ReviewDemo() {
  const { ref, step } = useScene(TIMES, 5);
  const typed = useTyped(DRAFTS[0], step === 1, step === 2);
  const second = step >= 3;
  const done = step === 5;
  const text = second ? DRAFTS[1] : typed;
  const left = done ? 7 : 8;
  return (
    <div ref={ref} role="img" aria-label="리뷰함에서 더비서가 쓴 답글 초안 가운데 두 번째를 골라 네이버에 등록하는 화면" className="in-window p-3 sm:p-4">
      <div aria-hidden>
        <div className="flex items-center gap-2 overflow-hidden pb-3 sm:pb-4">
          <span className="flex h-10 shrink-0 items-center rounded-xl bg-muted p-1 text-label">
            <span className="flex h-8 items-center rounded-lg bg-on px-3 font-semibold shadow-lift tabular">답할 것 {left}</span>
            <span className="px-3 text-ink-2">답한 것</span>
            <span className="px-3 text-ink-2">전체</span>
          </span>
          {CHANNEL.map(([ch, n, c]) => (
            <span key={ch} className="hidden h-9 shrink-0 items-center gap-2 rounded-full bg-muted pr-4 pl-3 text-label sm:flex">
              <ChannelIcon channel={ch} size={20} /> {n} <span className="font-normal text-ink-2 tabular">{ch === 'naver' && done ? c - 1 : c}</span>
            </span>
          ))}
        </div>
        <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
          <div className="rounded-[20px] bg-block p-5 sm:p-8">
            <div className="flex items-center gap-3">
              <ChannelIcon channel="naver" size={40} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-base font-semibold">연남동주민 <Stars value={5} size={16} /></p>
                <p className="text-label font-normal text-ink-2">네이버 · 7번째 방문</p>
              </div>
              <Badge tone="info" dot>긍정</Badge>
            </div>
            <p className="mt-4 text-base font-normal">된장찌개가 진짜 집밥 맛이에요! 반찬도 매번 바뀌고 일주일에 두 번은 오는 것 같아요 ㅎㅎ</p>
            <div className="lt-tile mt-5 rounded-2xl bg-card p-4 sm:p-5">
              <div className="flex h-7 items-center justify-between">
                <p className="flex items-center gap-1 text-label font-semibold">
                  <Sparkles className="size-4 text-brand-mark" /> {done ? '등록한 답글' : '더비서 답글'}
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
              <div className="mt-4 flex h-10 items-center gap-2">
                {done ? (
                  <Done>네이버에 등록했어요</Done>
                ) : (
                  <>
                    <Btn tone={step < 2 ? 'off' : 'dark'} press={step === 4}>네이버에 등록</Btn>
                    <Btn><PenSquare className="hidden size-5 sm:block" /> 고치기</Btn>
                    <span className="ml-auto hidden items-center gap-1 text-label text-ink-2 sm:flex"><Wand className="size-4" /> 다르게 써줘</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="hidden rounded-[20px] bg-block-hi p-6 lg:block">
            <p className="text-label text-ink-2">답할 리뷰</p>
            <p className="mt-1 flex items-baseline gap-1"><span key={left} className="in-pop text-4xl tabular">{left}</span><span className="text-lg">개</span></p>
            <div className="mt-5 border-t border-line pt-5">
              <p className="text-base font-semibold">긍정 리뷰 3개</p>
              <p className="mt-1 text-label font-normal text-ink-2">첫 번째 초안으로 한 번에 올려요</p>
              <Btn tone="brand" className="mt-4 w-full"><CheckCheck className="size-5" /> 한 번에 등록</Btn>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
