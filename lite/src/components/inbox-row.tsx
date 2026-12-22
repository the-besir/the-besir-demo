'use client';

import { ago, SENTIMENT_LABEL, type InboxItem } from '@lite/shared';
import { Badge, ChannelIcon, Stars, cn } from '@lite/ui';
import { CheckCircle2, Clock3, Image as ImageIcon, Loader2, Sparkles, XCircle } from 'lucide-react';

export function sentimentTone(s: InboxItem['ai']['sentiment']) {
  return s === 'neg' ? 'bad' : s === 'mix' ? 'warn' : s === 'pos' ? 'info' : 'neutral';
}

export function ReplyState({ item }: { item: InboxItem }) {
  const r = item.reply;
  if (r.status === 'posted')
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-ok">
        <CheckCircle2 className="size-3.5" /> {r.auto ? '자동 답글' : '답글 완료'}
      </span>
    );
  if (r.status === 'queued')
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-info">
        <Loader2 className="size-3.5 animate-spin" /> 등록 중
      </span>
    );
  if (r.status === 'failed')
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-bad">
        <XCircle className="size-3.5" /> 등록 실패
      </span>
    );
  if (r.status === 'drafting')
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand">
        <Loader2 className="size-3.5 animate-spin" /> AI 작성 중
      </span>
    );
  if (item.drafts.length)
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand">
        <Sparkles className="size-3.5" /> 초안 {item.drafts.length}개
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-3">
      <Clock3 className="size-3.5" /> 초안 준비 중
    </span>
  );
}

export function InboxRow({ item, active, onClick, selectable, selected, onSelect }: { item: InboxItem; active?: boolean; onClick: () => void; selectable?: boolean; selected?: boolean; onSelect?: () => void }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={selectable ? onSelect : onClick}
      onKeyDown={(e) => e.key === 'Enter' && (selectable ? onSelect?.() : onClick())}
      className={cn(
        'group relative flex cursor-pointer gap-3 px-4 py-4 transition lg:px-5',
        active ? 'bg-brand-soft/60' : 'hover:bg-muted/60 active:bg-muted',
      )}
    >
      {active && <span className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-brand" />}
      {selectable && (
        <span className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border-2 transition', selected ? 'border-brand bg-brand text-white' : 'border-line-strong')}>
          {selected && <CheckCircle2 className="size-3.5" />}
        </span>
      )}
      <ChannelIcon channel={item.channel} size={30} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-[14px] font-bold">{item.author ?? '손님'}</span>
          {item.rating != null && <Stars value={item.rating} size={12} />}
          <span className="ml-auto shrink-0 text-xs text-ink-3">{ago(item.writtenAt)}</span>
        </div>
        <p className="mt-1 line-clamp-2 text-[14px] leading-relaxed text-ink-2">{item.body}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {item.ai.sentiment && (
            <Badge tone={sentimentTone(item.ai.sentiment)} dot>
              {SENTIMENT_LABEL[item.ai.sentiment]}
            </Badge>
          )}
          {item.ai.note && <span className="truncate text-xs text-ink-3">{item.ai.note}</span>}
          {item.photos.length > 0 && (
            <span className="inline-flex items-center gap-0.5 text-xs text-ink-3">
              <ImageIcon className="size-3.5" />
              {item.photos.length}
            </span>
          )}
          <span className="ml-auto">
            <ReplyState item={item} />
          </span>
        </div>
      </div>
    </div>
  );
}
