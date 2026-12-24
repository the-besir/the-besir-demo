'use client';

import { cn, Check } from '@lite/ui';
import type { ReactNode } from 'react';

export const STORE = '온기식당 연남점';

/** 버튼처럼 보이는 그림 (제품 화면 속). 눌리는 장면은 press */
export function Btn({ children, tone = 'gray', press, className }: { children: ReactNode; tone?: 'gray' | 'dark' | 'brand' | 'ok' | 'off'; press?: boolean; className?: string }) {
  const c = { gray: 'bg-muted text-ink', dark: 'bg-inverse text-inverse-ink', brand: 'bg-brand text-brand-on', ok: 'bg-ok-soft text-ok', off: 'bg-muted text-ink-3' }[tone];
  return <span className={cn('inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-label whitespace-nowrap transition duration-200', c, press && 'scale-[0.96]', className)}>{children}</span>;
}

/** 휴대폰 틀. 폭은 바깥에서 정한다 */
export function Phone({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('in-phone overflow-hidden rounded-[44px] bg-[#0a0d12] p-2 shadow-[0_32px_64px_-24px_rgb(16_24_40/0.36)]', className)}>
      <div className="relative overflow-hidden rounded-[36px] bg-canvas">
        <div className="flex h-12 items-center justify-between px-6 text-label font-semibold tabular">
          9:41
          <span className="absolute top-3 left-1/2 h-6 w-20 -translate-x-1/2 rounded-full bg-[#0a0d12]" />
          <svg width="24" height="12" viewBox="0 0 24 12" aria-hidden>
            <rect x="0.5" y="0.5" width="20" height="11" rx="3" fill="none" stroke="currentColor" opacity="0.4" />
            <rect x="2" y="2" width="15" height="8" rx="2" fill="currentColor" />
            <rect x="22" y="4" width="2" height="4" rx="1" fill="currentColor" opacity="0.4" />
          </svg>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Done({ children }: { children: ReactNode }) {
  return (
    <span className="in-pop inline-flex items-center gap-1 text-label text-ok">
      <Check className="size-4" /> {children}
    </span>
  );
}
