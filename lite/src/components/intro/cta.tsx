'use client';

import { cn } from '@lite/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';

/** 소개 페이지의 버튼 모양 링크. 모양은 Button(lg · md)과 같다 */
export function CtaLink({ href, tone = 'brand', size = 'lg', children, className }: { href: string; tone?: 'brand' | 'dark' | 'gray'; size?: 'lg' | 'md'; children: ReactNode; className?: string }) {
  const c = { brand: 'bg-brand text-brand-on hover:bg-brand-hover', dark: 'bg-inverse text-inverse-ink hover:opacity-90', gray: 'bg-card text-ink hover:bg-hover' }[tone];
  return (
    <Link href={href} className={cn('inline-flex items-center justify-center rounded-xl font-medium whitespace-nowrap transition-colors active:scale-[0.98]', size === 'lg' ? 'h-12 px-6 text-base' : 'h-10 px-4 text-sm', c, className)}>
      {children}
    </Link>
  );
}
