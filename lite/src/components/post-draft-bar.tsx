'use client';

import { Button, cn } from '@lite/ui';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/app-context';
import { postDraftKey } from '@/lib/post-draft';
import { clearDraft, draftLine, useDraft } from './post-composer/draft';

/** 쓰던 게시글 이어 쓰기 (게시물 목록 · 채널 연결 화면). 쓰던 글이 없으면 아무것도 그리지 않는다 */
export function PostDraftBar({ className, canClear }: { className?: string; canClear?: boolean }) {
  const { me } = useApp();
  const router = useRouter();
  const key = postDraftKey(me?.id);
  const d = useDraft(key);
  if (!d || !key) return null;
  return (
    <div className={cn('flex flex-wrap items-center gap-3 rounded-2xl bg-brand-soft p-4', className)}>
      <div className="min-w-48 flex-1">
        <p className="text-base font-semibold text-ink">쓰던 게시글이 있어요</p>
        <p className="truncate text-sm text-ink-2">{draftLine(d)}</p>
      </div>
      <div className="flex gap-2">
        {canClear && (
          <Button variant="ghost" onClick={() => window.confirm('쓰던 글을 지울까요? 지우면 되돌릴 수 없어요.') && clearDraft(key)}>
            지우기
          </Button>
        )}
        <Button onClick={() => router.push('/posts/new')}>이어 쓰기</Button>
      </div>
    </div>
  );
}
