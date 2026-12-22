'use client';

import { Card, cn } from '@lite/ui';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

export function SettingsGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div>
      {title && <p className="mb-2 px-1 text-[13px] font-semibold text-ink-3">{title}</p>}
      <Card className="divide-y divide-line overflow-hidden">{children}</Card>
    </div>
  );
}

export function SettingsRow({ href, icon, title, detail, right, onClick, danger }: { href?: string; icon?: ReactNode; title: ReactNode; detail?: ReactNode; right?: ReactNode; onClick?: () => void; danger?: boolean }) {
  const inner = (
    <>
      {icon && <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', danger ? 'bg-bad-soft text-bad' : 'bg-muted text-ink-2')}>{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className={cn('block text-[15px] font-semibold', danger && 'text-bad')}>{title}</span>
        {detail && <span className="block truncate text-[13px] text-ink-3">{detail}</span>}
      </span>
      {right}
      {(href || onClick) && !right && <ChevronRight className="size-5 shrink-0 text-ink-3" />}
    </>
  );
  const cls = 'flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-muted/60 active:bg-muted';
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
