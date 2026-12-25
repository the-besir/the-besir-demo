'use client';

/** 바로 답하기: 리뷰마다 AI 답글이 붙어 있어, 읽고 그 자리에서 등록한다 */
import { CHANNELS, type InboxItem } from '@lite/shared';
import { Button, Textarea, PenSquare } from '@lite/ui';
import { useEffect, useRef, useState } from 'react';
import { DraftTabs, HintButton, HintRow, Length, PostedReply, ReplyTitle, Writing } from './reply-parts';
import { ReviewBody } from './review-body';
import { useReply } from './use-reply';

export function InboxFeed({ items, focusId }: { items: InboxItem[]; focusId: string | null }) {
  return (
    <div className="flex flex-col lg:gap-4">
      {items.map((it, i) => (
        <FeedItem key={it.id} item={it} focus={it.id === focusId} first={i === 0} />
      ))}
    </div>
  );
}

function FeedItem({ item, focus, first }: { item: InboxItem; focus: boolean; first: boolean }) {
  const r = useReply(item);
  const ref = useRef<HTMLElement>(null);
  const [edit, setEdit] = useState(false);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (focus && !first) ref.current?.scrollIntoView({ block: 'center' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <article ref={ref} className={first ? 'lt-card is-first' : 'lt-card'}>
      <ReviewBody item={item} />
      <div className="mt-5 lt-tile rounded-2xl p-4">
        {r.done ? (
          <PostedReply item={item} />
        ) : (
          <>
            <div className="flex h-7 items-center justify-between gap-3">
              <ReplyTitle r={r} />
              <DraftTabs r={r} />
            </div>
            {r.waiting ? (
              <Writing className="mt-3" />
            ) : edit ? (
              <>
                <Textarea autoFocus aria-label="보낼 답글" value={r.text} onChange={(e) => r.write(e.target.value)} className="mt-3 field-sizing-content min-h-24 font-normal" />
                <div className="mt-2 text-right">
                  <Length r={r} item={item} />
                </div>
              </>
            ) : (
              <p className="mt-2 text-base font-normal whitespace-pre-wrap">{r.text}</p>
            )}
            {hint && (
              <div className="mt-3">
                <HintRow r={r} onClose={() => setHint(false)} />
              </div>
            )}
            <div className="mt-4 flex items-center gap-2">
              <Button variant="dark" onClick={r.send} loading={r.sending} disabled={!r.canSend || r.waiting}>
                {CHANNELS[item.channel].short}에 등록
              </Button>
              <Button variant="secondary" onClick={() => setEdit((v) => !v)} disabled={r.waiting}>
                {!edit && <PenSquare className="hidden size-5 sm:block" />} {edit ? '다 고쳤어요' : '고치기'}
              </Button>
              <span className="ml-auto">
                <HintButton r={r} open={hint} onClick={() => setHint((v) => !v)} />
              </span>
            </div>
          </>
        )}
      </div>
    </article>
  );
}
