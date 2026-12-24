'use client';

import { ago, SENTIMENT_LABEL, type InboxItem } from '@lite/shared';
import { Badge, ChannelIcon, Stars, CheckCircle, Clock, ImageIcon, Loader, Sparkles, XCircle } from '@lite/ui';

export function sentimentTone(s: InboxItem['ai']['sentiment']) {
  return s === 'neg' ? 'bad' : s === 'mix' ? 'warn' : s === 'pos' ? 'info' : 'neutral';
}

export function ReplyState({ item }: { item: InboxItem }) {
  const r = item.reply;
  if (r.status === 'posted')
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-ok">
        <CheckCircle className="size-4" /> {r.auto ? '자동 답글' : '답글 완료'}
      </span>
    );
  if (r.status === 'queued')
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-info">
        <Loader className="size-4 animate-spin" /> 등록 중
      </span>
    );
  if (r.status === 'failed')
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-bad">
        <XCircle className="size-4" /> 등록 실패
      </span>
    );
  if (r.status === 'drafting')
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-ink">
        <Loader className="size-4 animate-spin" /> AI 작성 중
      </span>
    );
  if (item.drafts.length)
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-ink">
        <Sparkles className="size-4" /> 초안 {item.drafts.length}개
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-2">
      <Clock className="size-4" /> 초안 준비 중
    </span>
  );
}

/** 리뷰 한 줄 미리보기 (홈) */
export function InboxRow({ item, onClick }: { item: InboxItem; onClick: () => void }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
      className="flex cursor-pointer items-start gap-3 py-4"
    >
      <ChannelIcon channel={item.channel} size={24} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-base font-semibold">{item.author ?? '손님'}</span>
          {item.rating != null && <Stars value={item.rating} size={16} />}
          <span className="ml-auto shrink-0 text-xs text-ink-2">{ago(item.writtenAt)}</span>
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-ink">{item.body}</p>
        <div className="mt-3 flex items-center gap-2">
          {item.ai.sentiment && (
            <Badge tone={sentimentTone(item.ai.sentiment)} dot>
              {SENTIMENT_LABEL[item.ai.sentiment]}
            </Badge>
          )}
          {item.ai.note && <span className="min-w-0 truncate text-xs text-ink-2">{item.ai.note}</span>}
          {item.photos.length > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs text-ink-2">
              <ImageIcon className="size-4" />
              {item.photos.length}
            </span>
          )}
          <span className="ml-auto flex shrink-0">
            <ReplyState item={item} />
          </span>
        </div>
      </div>
    </div>
  );
}
