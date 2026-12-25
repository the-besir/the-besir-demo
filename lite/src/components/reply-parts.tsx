'use client';

/** 답글 쓰는 자리의 조각들: 초안 고르기 · 다르게 써줘 · 글자 수 · 등록된 답글 */
import { ago, CHANNELS, type InboxItem } from '@lite/shared';
import { Button, Input, cn, Refresh, Sparkles, Wand } from '@lite/ui';
import { useState } from 'react';
import { ReplyState } from './inbox-row';
import type { Reply } from './use-reply';

/** 초안 1 · 2 · 3 */
export function DraftTabs({ r }: { r: Reply }) {
  if (r.waiting || r.drafts.length < 2) return null;
  return (
    <div role="tablist" aria-label="답글 초안" className="flex gap-1">
      {r.drafts.map((_, i) => (
        <button
          key={i}
          type="button"
          role="tab"
          aria-selected={r.pick === i}
          aria-label={`초안 ${i + 1}`}
          onClick={() => r.choose(i)}
          className={cn(
            'relative flex h-7 min-w-7 items-center justify-center rounded-lg text-label font-semibold tabular transition-colors after:absolute after:-inset-x-0.5 after:-inset-y-2',
            r.pick === i ? 'bg-inverse text-inverse-ink' : 'text-ink-2 hover:bg-hover hover:text-ink',
          )}
        >
          {i + 1}
        </button>
      ))}
    </div>
  );
}

export function ReplyTitle({ r }: { r: Reply }) {
  return (
    <h3 className="flex min-w-0 items-center gap-1 text-label font-semibold">
      <Sparkles className="size-4 text-brand-mark" /> {r.edited ? '고친 답글' : '더비서 답글'}
    </h3>
  );
}

export function Writing({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2 py-1', className)}>
      <div className="h-3 w-11/12 animate-pulse rounded-lg bg-hover" />
      <div className="h-3 w-4/5 animate-pulse rounded-lg bg-hover" />
      <div className="h-3 w-1/2 animate-pulse rounded-lg bg-hover" />
      <p className="mt-1 text-xs text-ink-2">더비서가 사장님 말투로 쓰고 있어요</p>
    </div>
  );
}

/** 글자 수. 짧거나 길면 까닭을 같이 알린다 */
export function Length({ r, item }: { r: Reply; item: InboxItem }) {
  const bad = r.tooLong || (r.tooShort && r.len > 0);
  return (
    <span className={cn('text-xs tabular', bad ? 'text-bad' : 'text-ink-2')}>
      {r.tooShort && r.len > 0 ? `${CHANNELS[item.channel].short}는 ${r.limit.min}자부터 등록돼요 · ` : ''}
      {r.len} / {r.limit.max}
    </span>
  );
}

/** '다르게 써줘' 를 누르면 나오는 부탁 칸 */
export function HintRow({ r, onClose }: { r: Reply; onClose: () => void }) {
  const [hint, setHint] = useState('');
  const go = async () => (await r.redraft(hint)) && onClose();
  return (
    <div className="flex gap-2">
      <Input autoFocus inputSize="md" placeholder="예: 더 짧게, 쿠폰 안내 넣어서" value={hint} onChange={(e) => setHint(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && go()} aria-label="어떻게 고칠까요" />
      <Button variant="secondary" onClick={go} loading={r.redrafting}>
        {!r.redrafting && <Refresh className="size-5" />}다시
      </Button>
    </div>
  );
}

export function HintButton({ r, open, onClick }: { r: Reply; open: boolean; onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" className="after:inset-x-0" onClick={onClick} disabled={r.redrafting} aria-expanded={open}>
      <Wand className="size-4" /> 다르게 써줘
    </Button>
  );
}

/** 이미 올린 답글 */
export function PostedReply({ item }: { item: InboxItem }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-label font-semibold">내 답글{item.reply.at && <span className="font-normal text-ink-2"> · {ago(item.reply.at)}</span>}</h3>
        <ReplyState item={item} />
      </div>
      <p className="mt-2 text-base font-normal whitespace-pre-wrap">{item.reply.body}</p>
    </div>
  );
}
