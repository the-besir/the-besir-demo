'use client';

/** 첫 화면: 제품 화면이 크게 깔리고 제목이 왼쪽 아래. 둘레에 하루 동안 생기는 일(알림 · 답글 · 게시물)이 카드로 떠 있다 */
import { CtaLink } from './cta';
import { HeroFloats, HeroWindow } from './hero-demo';
import { WRAP } from './wrap';

export function Hero() {
  return (
    <section className="relative flex h-svh min-h-[640px] flex-col overflow-hidden bg-block">
      <div className="absolute inset-x-0 top-24 sm:top-28">
        <div className={WRAP}><HeroWindow /></div>
      </div>
      <div aria-hidden className="in-fade pointer-events-none absolute inset-x-0 bottom-0 h-[420px] sm:h-[332px]" />
      <div className="pointer-events-none absolute inset-x-0 top-28">
        <div className={WRAP}><div className="relative"><HeroFloats /></div></div>
      </div>
      <div className="relative mt-auto flex flex-col gap-6 px-5 pb-10 sm:px-8 sm:pb-12 lg:flex-row lg:items-end lg:justify-between lg:px-12">
        <h1 className="in-h1">
          리뷰 답글부터 인스타까지
          <br />
          <span className="text-ink-2">사장님은 확인만 하세요</span>
        </h1>
        <div className="flex shrink-0 flex-wrap gap-2 lg:pb-2">
          <CtaLink href="/login">시작하기</CtaLink>
          <CtaLink href="#price" tone="gray">요금 보기</CtaLink>
        </div>
      </div>
    </section>
  );
}
