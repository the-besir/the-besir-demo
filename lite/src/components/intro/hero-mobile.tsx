'use client';

/** 휴대폰 첫 화면의 제품 그림. 리뷰 답글 · 매출 · 인스타가 스크롤 없이 다 보여야 한다 */
import { ChannelIcon, cn, Heart, Sparkles, Stars } from '@lite/ui';
import Image from 'next/image';
import kukbap from '@/app/intro/img/dish-0.webp';
import { useScene } from './motion';
import { Done } from './parts';
import { DAYS, heat, LEAD, SideSplit, TOTAL } from './sales-demo';

const tint = (v: number) => `color-mix(in srgb, var(--c-brand) ${heat(v)}%, var(--c-card))`;

/** 매출 달력. 자리가 좁아 색만 보여 준다 */
function Month() {
  return (
    <div className="mt-3 grid grid-cols-7 gap-1">
      {Array.from({ length: LEAD }, (_, i) => <span key={`x${i}`} />)}
      {DAYS.slice(0, 25).map((v, i) => <span key={i} className="h-2.5 rounded-[4px]" style={{ background: tint(v) }} />)}
    </div>
  );
}

function Reply({ done, press }: { done: boolean; press: boolean }) {
  return (
    <>
      <div className="flex items-center gap-3">
        <ChannelIcon channel="bm" size={32} />
        <p className="min-w-0 flex-1 text-sm font-semibold">성산동김씨</p>
        <Stars value={5} size={14} />
      </div>
      <p className="mt-3 text-sm font-normal">국물이 하나도 안 새고 왔어요!</p>
      <div className="mt-3 rounded-xl bg-brand-soft p-3">
        <p className="flex items-center justify-between gap-2 text-label font-semibold text-brand-ink">
          <span className="flex items-center gap-1"><Sparkles className="size-4" /> 더비서 답글</span>
          {done ? <Done>등록했어요</Done> : <span className={cn('transition-opacity', press && 'opacity-60')}>{press ? '등록 중' : '준비됐어요'}</span>}
        </p>
        <p className="mt-1 text-sm">두 번 싸서 보내고 있어요. 또 뵐게요 😊</p>
      </div>
    </>
  );
}

const SEND = [2000, 900, 4600];
const CARD = 'in-window !rounded-[20px] p-4';

/** 매출 · 인스타 · 답글 카드 세 장 */
export function MobileCards() {
  const { ref, step } = useScene(SEND, 2);
  return (
    <div ref={ref} role="img" aria-label="이번 달 매출 4,623만원, 홀 2,522만원과 배달 2,101만원, 인스타에 올린 게시물, 배달의민족 리뷰에 달린 더비서 답글" className="grid grid-cols-2 gap-3">
      <div className={CARD}>
        <p className="text-label text-ink-2">12월 매출</p>
        <p className="mt-1 flex items-baseline gap-1 whitespace-nowrap"><span className="text-2xl tabular">4,623</span><span className="text-sm">만원</span></p>
        <Month />
        <SideSplit {...TOTAL} small className="mt-3" />
      </div>
      <div className={cn(CARD, 'flex flex-col !p-2')}>
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl">
          <Image src={kukbap} alt="" fill priority sizes="180px" className="object-cover" />
        </div>
        <p className="flex items-center gap-2 px-2 pt-2 pb-1 text-label font-semibold"><ChannelIcon channel="ig" size={20} /> <span className="whitespace-nowrap">올렸어요</span>
          <span className="ml-auto hidden min-[360px]:flex items-center gap-1 font-normal text-ink-2 tabular"><Heart className="size-4" /> 128</span>
        </p>
      </div>
      <div className={cn(CARD, 'col-span-2')}><Reply done={step === 2} press={step === 1} /></div>
    </div>
  );
}
