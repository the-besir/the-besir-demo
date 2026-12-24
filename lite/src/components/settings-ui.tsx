'use client';

import { Card, ChevronRight, cn } from '@lite/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';

/** 제목 + 줄 목록 한 덩어리 */
export function SettingsGroup({ title, sub, first, children }: { title?: ReactNode; sub?: ReactNode; first?: boolean; children: ReactNode }) {
  return (
    <Card first={first} className="lg:py-5">
      {title && (
        <div className="mb-1">
          <h2 className="text-lg font-semibold">{title}</h2>
          {sub && <p className="mt-1 text-label text-ink-2">{sub}</p>}
        </div>
      )}
      <div className="divide-y divide-line">{children}</div>
    </Card>
  );
}

export function SettingsRow({ href, icon, title, detail, right, onClick, danger }: { href?: string; icon?: ReactNode; title: ReactNode; detail?: ReactNode; right?: ReactNode; onClick?: () => void; danger?: boolean }) {
  const inner = (
    <>
      {icon && <span className={cn('shrink-0', danger ? 'text-bad' : 'text-ink-2')}>{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className={cn('block text-base font-medium', danger && 'text-bad')}>{title}</span>
        {detail && <span className="mt-0.5 block text-label text-ink-2">{detail}</span>}
      </span>
      {right}
      {(href || onClick) && !right && !danger && <ChevronRight className="size-5 shrink-0 text-ink-3" />}
    </>
  );
  const cls = 'group flex min-h-14 w-full items-center gap-3 py-3 text-left';
  if (href)
    return (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    );
  if (onClick)
    return (
      <button onClick={onClick} className={cls}>
        {inner}
      </button>
    );
  return <div className={cls}>{inner}</div>;
}
