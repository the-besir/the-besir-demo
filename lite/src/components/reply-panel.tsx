'use client';

/** 리뷰 · 댓글 상세: 원문 + AI 분석 + 초안 3개 고르기 · 고치기 · 등록 */
import { ago, CHANNELS, SENTIMENT_LABEL, type AiJobState, type InboxItem } from '@lite/shared';
import { Badge, Button, ChannelTag, Input, Stars, Textarea, cn, useToast } from '@lite/ui';
import { Check, CheckCircle2, ExternalLink, RefreshCw, Send, Sparkles, Wand2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, waitJob } from '@/lib/api';
import { invalidate } from '@/lib/query';
import { ReplyState, sentimentTone } from './inbox-row';

export function ReplyPanel({ item, onDone }: { item: InboxItem; onDone?: (next?: boolean) => void }) {
  const toast = useToast();
  const [pick, setPick] = useState(0);
  const [text, setText] = useState(item.drafts[0] ?? '');
  const [edited, setEdited] = useState(false);
  const [sending, setSending] = useState(false);
  const [redrafting, setRedrafting] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [hint, setHint] = useState('');
  const [drafts, setDrafts] = useState(item.drafts);

  useEffect(() => {
    setDrafts(item.drafts);
    setPick(0);
    setText(item.drafts[0] ?? '');
    setEdited(false);
    setHintOpen(false);
    setHint('');
  }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const limit = CHANNELS[item.channel].reply ?? { min: 1, max: 1000 };
  const len = text.trim().length;
  const tooShort = len < limit.min;
  const tooLong = len > limit.max;
  const done = item.reply.status === 'posted' || item.reply.status === 'queued';

  async function send() {
    setSending(true);
    try {
      await api.reply(item.id, text.trim());
      toast(CHANNELS[item.channel].via === 'mac' ? '등록을 맡겼어요. 1~2분 안에 네이버에 올라가요' : '답글을 등록했어요', { tone: 'ok' });
      invalidate(`inbox:${item.storeId}`);
      invalidate(`home:${item.storeId}`);
      onDone?.(true);
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setSending(false);
    }
  }

  async function redraft() {
    setRedrafting(true);
    try {
      const first = await api.redraft(item.id, hint || undefined);
      const r = await waitJob(first as AiJobState<string[]>);
      if (r.status === 'done' && r.result) {
        setDrafts(r.result);
        setPick(0);
        setText(r.result[0]);
        setEdited(false);
        setHintOpen(false);
        setHint('');
        invalidate(`inbox:${item.storeId}`);
      } else toast('AI 가 바빠요. 준비되면 알려 드릴게요');
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setRedrafting(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* 원문 */}
      <section>
        <div className="flex items-center gap-2">
          <ChannelTag channel={item.channel} />
          <span className="text-xs text-ink-3">· {ago(item.writtenAt)}</span>
          {item.visitCount != null && item.visitCount > 1 && <Badge tone="brand">{item.visitCount}번째 방문</Badge>}
          {item.url && (
            <a href={item.url} target="_blank" rel="noreferrer" className="ml-auto text-ink-3 hover:text-ink" aria-label="원문 열기">
              <ExternalLink className="size-4" />
            </a>
          )}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <span className="text-[17px] font-bold">{item.author ?? '손님'}</span>
          <Stars value={item.rating} size={16} />
        </div>
        {item.post && (
          <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-muted p-2.5">
            {item.post.thumb && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.post.thumb} alt="" className="size-10 rounded-lg object-cover" />
            )}
            <p className="line-clamp-2 text-xs text-ink-2">내 게시물 · {item.post.caption}</p>
          </div>
        )}
        <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-wrap text-ink">{item.body}</p>
        {item.photos.length > 0 && (
          <div className="scrollbar-none mt-3 flex gap-2 overflow-x-auto">
            {item.photos.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p} src={p} alt="" className="size-24 shrink-0 rounded-xl object-cover" />
            ))}
          </div>
        )}
        {item.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.tags.map((t) => (
              <span key={t} className="rounded-md bg-muted px-2 py-0.5 text-xs text-ink-2">
                {t}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* AI 분석 */}
      {item.ai.sentiment && (
        <section className="rounded-2xl border border-line p-3.5">
          <p className="flex items-center gap-1.5 text-[13px] font-bold text-ink-2">
            <Sparkles className="size-4 text-brand" /> AI 분석
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge tone={sentimentTone(item.ai.sentiment)} dot>
              {SENTIMENT_LABEL[item.ai.sentiment]}
            </Badge>
            {item.ai.topics.map((t) => (
              <Badge key={t}>#{t}</Badge>
            ))}
          </div>
          {item.ai.note && <p className="mt-2 text-[13px] text-ink-2">{item.ai.note}</p>}
        </section>
      )}

      {/* 답글 */}
      {done ? (
        <section className="rounded-2xl bg-ok-soft/60 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[13px] font-bold text-ok">
              <CheckCircle2 className="size-4" /> 내 답글
            </span>
            <ReplyState item={item} />
          </div>
          <p className="text-[15px] leading-relaxed whitespace-pre-wrap">{item.reply.body}</p>
          {item.reply.at && <p className="mt-2 text-xs text-ink-3">{ago(item.reply.at)} 등록</p>}
        </section>
      ) : (
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h4 className="text-[15px] font-bold">AI 답글 초안</h4>
            <button onClick={() => setHintOpen((v) => !v)} className="flex items-center gap-1 text-[13px] font-semibold text-brand" disabled={redrafting}>
              <Wand2 className="size-4" /> 다르게 써줘
            </button>
          </div>

          {hintOpen && (
            <div className="mb-3 flex gap-2">
              <Input className="h-10 text-sm" placeholder="예: 더 짧게, 서비스 쿠폰 안내 넣어서" value={hint} onChange={(e) => setHint(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && redraft()} />
              <Button size="md" variant="soft" onClick={redraft} loading={redrafting}>
                {!redrafting && <RefreshCw className="size-4" />}다시
              </Button>
            </div>
          )}

          {redrafting || item.reply.status === 'drafting' || drafts.length === 0 ? (
            <div className="flex flex-col gap-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="animate-pulse rounded-2xl border border-line p-4">
                  <div className="h-3 w-3/4 rounded bg-muted" />
                  <div className="mt-2 h-3 w-1/2 rounded bg-muted" />
                </div>
              ))}
              <p className="text-center text-xs text-ink-3">AI 가 사장님 말투로 쓰고 있어요…</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {drafts.map((d, i) => (
                <button
                  key={i}
                  onClick={() => {
                    if (edited && !confirm('고친 내용이 사라져요. 이 초안으로 바꿀까요?')) return;
                    setPick(i);
                    setText(d);
                    setEdited(false);
                  }}
                  className={cn(
                    'relative rounded-2xl border p-3.5 pr-10 text-left text-[14px] leading-relaxed transition',
                    pick === i ? 'border-brand bg-brand-soft/50 ring-2 ring-brand/15' : 'border-line hover:border-line-strong',
                  )}
                >
                  <span className="line-clamp-3">{d}</span>
                  <span className={cn('absolute top-3.5 right-3.5 flex size-5 items-center justify-center rounded-full border-2', pick === i ? 'border-brand bg-brand text-white' : 'border-line-strong')}>
                    {pick === i && <Check className="size-3" strokeWidth={3} />}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[13px] font-semibold text-ink-2">보낼 답글 {edited && <span className="text-brand">· 고침</span>}</span>
              <span className={cn('text-xs tabular', tooLong || (tooShort && len > 0) ? 'text-bad' : 'text-ink-3')}>
                {len} / {limit.max}
              </span>
            </div>
            <Textarea
              rows={5}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setEdited(true);
              }}
              placeholder="답글을 써 주세요"
            />
            {tooShort && len > 0 && <p className="mt-1 text-xs text-bad">{CHANNELS[item.channel].short} 답글은 {limit.min}자 이상이어야 해요</p>}
          </div>
        </section>
      )}

      {!done && (
        <div className="sticky -bottom-5 -mx-5 -mb-5 flex gap-2 border-t border-line bg-card px-5 pt-3 pb-[max(12px,var(--lite-safe-bottom,env(safe-area-inset-bottom)))] lg:static lg:mx-0 lg:mb-0 lg:border-0 lg:p-0">
          <Button variant="secondary" size="lg" onClick={() => onDone?.(true)} className="lg:hidden">
            나중에
          </Button>
          <Button size="lg" className="min-w-0 flex-1" onClick={send} loading={sending} disabled={tooShort || tooLong || redrafting}>
            {!sending && <Send className="size-4" />}
            {CHANNELS[item.channel].short}에 답글 등록
          </Button>
        </div>
      )}
    </div>
  );
}
