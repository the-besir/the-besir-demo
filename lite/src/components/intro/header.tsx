'use client';

/** 소개 페이지 헤더. 모양은 더비서 랜딩의 상단 바와 같다(화면 끝까지 붙는 띠, 메뉴는 오른쪽). 두 제품(더비서 · 더비서 라이트) 가운데 어디에 있는지 보이고, 서로 오갈 수 있다 */
import { ExternalLink, Menu, X } from '@lite/ui';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Logo } from '@/components/logo';
import { CtaLink } from './cta';
import { FRANCHISE_URL } from './wrap';

const NAV = [['#review', '리뷰 답글'], ['#sns', '인스타 · 스레드'], ['#sales', '홀 · 배달 매출'], ['#price', '요금'], ['#compare', '더비서와 차이']] as const;

export function Header() {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const out = (e: PointerEvent) => !menu.current?.contains(e.target as Node) && setOpen(false);
    addEventListener('keydown', esc);
    addEventListener('pointerdown', out);
    return () => {
      removeEventListener('keydown', esc);
      removeEventListener('pointerdown', out);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-20 -mb-16 border-b border-line bg-canvas/85 backdrop-blur-md">
      <div className="flex h-16 items-center px-5 sm:px-8 lg:px-12">
        <Link href="/intro" className="flex h-11 items-center" aria-label="더비서 라이트 처음으로"><Logo size={24} /></Link>
        <nav className="mr-8 ml-auto hidden gap-8 lg:flex" aria-label="소개">
          {NAV.map(([h, n]) => <a key={h} href={h} className="text-sm font-normal whitespace-nowrap text-ink-2 transition-colors hover:text-ink">{n}</a>)}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-2 lg:ml-0">
          <a href={FRANCHISE_URL} target="_blank" rel="noreferrer" className="in-switch hidden h-10 items-center gap-1 rounded-xl px-4 text-sm font-medium whitespace-nowrap sm:flex">본사용 더비서 <ExternalLink className="size-4" /></a>
          <CtaLink href="/login" size="md" tone="brand">시작하기</CtaLink>
          <div ref={menu} className="relative lg:hidden">
            <button type="button" aria-label={open ? '메뉴 닫기' : '메뉴 열기'} aria-expanded={open} onClick={() => setOpen(!open)} className="-mr-2 flex size-11 items-center justify-center rounded-xl">
              {open ? <X className="size-6" /> : <Menu className="size-6" />}
            </button>
            {open && (
              <div className="absolute top-14 right-0 w-60 animate-fade-in rounded-2xl bg-card p-2 shadow-pop ring-1 ring-line">
                {NAV.map(([h, n]) => <a key={h} href={h} onClick={() => setOpen(false)} className="flex h-11 items-center rounded-xl px-3 text-base hover:bg-muted">{n}</a>)}
                <a href={FRANCHISE_URL} target="_blank" rel="noreferrer" className="in-switch mt-2 flex h-12 items-center justify-between rounded-xl px-3 text-base font-medium">본사용 더비서 <ExternalLink className="size-5" /></a>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
