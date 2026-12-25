'use client';

/** 손님이 쓴 글: 누가 · 별점 · 언제 · 내용 · 사진 · AI 가 읽은 뜻 */
import { ago, CHANNELS, SENTIMENT_LABEL, type InboxItem } from '@lite/shared';
import { Badge, ChannelIcon, ExternalLink, Stars } from '@lite/ui';
import { sentimentTone } from './inbox-row';

export function ReviewBody({ item }: { item: InboxItem }) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <ChannelIcon channel={item.channel} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-base font-semibold">{item.author ?? '손님'}</span>
            <Stars value={item.rating} size={16} />
          </div>
          <p className="truncate text-label font-normal text-ink-2">
            {CHANNELS[item.channel].short} · {ago(item.writtenAt)}
            {item.visitCount != null && item.visitCount > 1 && ` · ${item.visitCount}번째 ${CHANNELS[item.channel].phase === 2 ? '주문' : '방문'}`}
          </p>
        </div>
        {item.ai.sentiment && (
          <Badge tone={sentimentTone(item.ai.sentiment)} dot>
            {SENTIMENT_LABEL[item.ai.sentiment]}
          </Badge>
        )}
        {item.url && (
          <a href={item.url} target="_blank" rel="noreferrer" className="relative text-ink-2 after:absolute after:-inset-3 hover:text-ink" aria-label="원문 열기">
            <ExternalLink className="size-5" />
          </a>
        )}
      </div>

      {item.post && (
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-tile p-3">
          {item.post.thumb && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.post.thumb} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
          )}
          <div className="min-w-0">
            <p className="text-xs text-ink-2">내 게시물</p>
            <p className="line-clamp-1 text-sm">{item.post.caption}</p>
          </div>
        </div>
      )}

      <p className="mt-4 text-base whitespace-pre-wrap text-ink">{item.body}</p>

      {item.photos.length > 0 && (
        <div className="scrollbar-none mt-4 flex gap-2 overflow-x-auto">
          {item.photos.map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p} src={p} alt="" className="size-24 shrink-0 rounded-xl object-cover" />
          ))}
        </div>
      )}

      {(item.ai.note || item.tags.length > 0) && <p className="mt-3 text-label font-normal text-ink-2">{[item.ai.note, ...item.tags].filter(Boolean).join(' · ')}</p>}
    </div>
  );
}
