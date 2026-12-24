'use client';

import { Card, CardHeader, Skeleton } from '@lite/ui';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useQuery } from '@/lib/query';
import { MoreLink } from './more-link';
import { InboxRow } from './inbox-row';

/** 홈: 답할 리뷰 3개 미리보기 */
export function InboxPreview() {
  const { storeId } = useApp();
  const router = useRouter();
  const q = useQuery(storeId ? `inbox:${storeId}:preview` : null, () => api.inbox(storeId!, { status: 'todo' }));
  const items = q.data?.items.slice(0, 3);
  return (
    <Card>
      <CardHeader title="먼저 답하면 좋은 리뷰" sub="불만 리뷰를 위로 올렸어요" action={<MoreLink href="/inbox">전체 보기</MoreLink>} className="mb-1" />
      <div className="divide-y divide-line">
        {!items ? (
          <Skeleton className="my-3 h-40" />
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-2">답할 리뷰가 없어요</p>
        ) : (
          items.map((it) => <InboxRow key={it.id} item={it} onClick={() => router.push(`${it.kind === 'comment' ? '/comments' : '/inbox'}?id=${it.id}`)} />)
        )}
      </div>
    </Card>
  );
}
