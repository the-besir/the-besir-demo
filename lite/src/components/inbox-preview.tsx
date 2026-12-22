'use client';

import { Card, CardHeader, Skeleton } from '@lite/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useQuery } from '@/lib/query';
import { InboxRow } from './inbox-row';

/** 홈: 답할 리뷰 3개 미리보기 */
export function InboxPreview() {
  const { storeId } = useApp();
  const router = useRouter();
  const q = useQuery(storeId ? `inbox:${storeId}:preview` : null, () => api.inbox(storeId!, { status: 'todo' }));
  const items = q.data?.items.slice(0, 3);
  return (
    <Card className="overflow-hidden">
      <CardHeader title="먼저 답하면 좋은 리뷰" sub="불만 리뷰를 위로 올렸어요" action={<Link href="/inbox" className="text-[13px] font-semibold text-brand">전체 보기</Link>} />
      <div className="mt-2 divide-y divide-line">
        {!items ? (
          <Skeleton className="m-5 h-40" />
        ) : items.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink-3">답할 리뷰가 없어요 🎉</p>
        ) : (
          items.map((it) => <InboxRow key={it.id} item={it} onClick={() => router.push(`${it.kind === 'comment' ? '/comments' : '/inbox'}?id=${it.id}`)} />)
        )}
      </div>
    </Card>
  );
}
