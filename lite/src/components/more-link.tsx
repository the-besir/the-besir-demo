import { ChevronRight } from '@lite/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';

/** 덩어리 제목 옆 '더 보기' 글자 버튼. 보이는 높이는 28, 누르는 자리는 44 */
export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="relative -mr-1 flex h-7 shrink-0 items-center gap-0.5 rounded-lg pl-2 text-label font-medium whitespace-nowrap text-ink-2 after:absolute after:-inset-2 hover:text-ink">
      {children} <ChevronRight className="size-4" />
    </Link>
  );
}
