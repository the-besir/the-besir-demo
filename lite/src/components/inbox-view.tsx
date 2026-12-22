'use client';

import { CHANNELS, type InboxChannel, type InboxItem, type InboxQuery, type Sentiment } from '@lite/shared';
import { Button, Card, ChannelIcon, Chip, Empty, Input, Segmented, Sheet, Skeleton, cn, useToast } from '@lite/ui';
import { CheckCheck, Inbox as InboxIcon, MousePointerClick, RefreshCw, Search, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { InboxRow } from '@/components/inbox-row';
import { ReplyPanel } from '@/components/reply-panel';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { invalidate, useQuery } from '@/lib/query';
import { useIsDesktop } from '@/lib/use-media';

/** 리뷰함(네이버 리뷰) · 댓글함(인스타 · 스레드 댓글). 답 안 한 것이 먼저 보인다 */
export function InboxView({ kind }: { kind: 'review' | 'comment' }) {
  return (
    <Suspense>
      <Inbox kind={kind} />
    </Suspense>
  );
}

const KIND_CHANNELS: Record<'review' | 'comment', InboxChannel[]> = { review: ['naver'], comment: ['ig', 'th'] };

const SENT: { value: Sentiment | 'all'; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'neg', label: '😟 부정' },
  { value: 'mix', label: '🤔 아쉬움' },
  { value: 'pos', label: '😊 긍정' },
];

function Inbox({ kind }: { kind: 'review' | 'comment' }) {
  const { storeId } = useApp();
  const sp = useSearchParams();
  const router = useRouter();
  const desktop = useIsDesktop();
  const toast = useToast();

  const [status, setStatus] = useState<'todo' | 'done' | 'all'>((sp.get('status') as 'todo') ?? 'todo');
  const [channel, setChannel] = useState<InboxChannel | 'all'>((sp.get('channel') as InboxChannel) ?? 'all');
  const [sentiment, setSentiment] = useState<Sentiment | 'all'>((sp.get('sentiment') as Sentiment) ?? 'all');
  const [search, setSearch] = useState('');
  const [selId, setSelId] = useState<string | null>(sp.get('id'));
  const [bulk, setBulk] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkConfirm, setBulkConfirm] = useState(false);
  const [collecting, setCollecting] = useState(false);

  async function collectNow() {
    setCollecting(true);
    try {
      const r = await api.collectNow(storeId!, kind);
      const what = kind === 'review' ? '리뷰' : '댓글';
      if (!r.connections) toast(`연결된 ${kind === 'review' ? '리뷰 채널' : '인스타 · 스레드'}이 없어요`, { tone: 'bad' });
      else if (r.errors.length) toast(`가져오지 못했어요. ${r.errors[0]}`, { tone: 'bad' });
      else if (kind === 'review') toast('리뷰를 가져오고 있어요. 몇 분 뒤에 보여요', { tone: 'ok' });
      else toast(r.comments ? `새 ${what} ${r.comments}개를 가져왔어요` : `새 ${what}이 없어요`, { tone: 'ok' });
      invalidate(`inbox:${storeId}`);
      invalidate(`home:${storeId}`);
    } catch (e) {
      toast((e as Error).message || '가져오지 못했어요', { tone: 'bad' });
    } finally {
      setCollecting(false);
    }
  }

  const query: InboxQuery = { kind, status, channel, sentiment, q: search || undefined };
  const key = storeId ? `inbox:${storeId}:${JSON.stringify(query)}` : null;
  const q = useQuery(key, () => api.inbox(storeId!, query), { refreshMs: 8000 });
  const items = q.data?.items;
  const counts = q.data?.counts;
  const sel = useMemo(() => items?.find((i) => i.id === selId) ?? null, [items, selId]);

  // PC: 처음엔 첫 항목을 열어 둔다
  useEffect(() => {
    if (desktop && items?.length && !items.some((i) => i.id === selId)) setSelId(items[0].id);
  }, [desktop, items, selId]);

  function next() {
    if (!items) return;
    const idx = items.findIndex((i) => i.id === selId);
    const nx = items.slice(idx + 1).find((i) => i.reply.status !== 'posted' && i.reply.status !== 'queued');
    if (desktop) setSelId(nx?.id ?? null);
    else setSelId(null);
  }

  const channels = useMemo(() => {
    const have = (Object.keys(counts?.byChannel ?? {}) as InboxChannel[]).filter((c) => (kind === 'comment') === (CHANNELS[c].auth === 'oauth'));
    // 댓글함은 인스타 · 스레드를 늘 같이 보여 준다 (한쪽에 아직 댓글이 없어도)
    if (kind === 'comment') return KIND_CHANNELS.comment;
    return have.length ? have : KIND_CHANNELS[kind];
  }, [counts, kind]);
  const bulkable = items?.filter((i) => i.reply.status === 'ready' && i.ai.sentiment === 'pos') ?? [];

  async function doBulk() {
    const ids = [...picked];
    await api.bulkReply(storeId!, ids);
    toast(`${ids.length}개 답글 등록을 맡겼어요`, { tone: 'ok' });
    setBulk(false);
    setPicked(new Set());
    setBulkConfirm(false);
    invalidate(`inbox:${storeId}`);
    invalidate(`home:${storeId}`);
  }

  return (
    <div>
      <PageHeader
        title={kind === 'review' ? '리뷰함' : '댓글함'}
        sub={counts ? `답 안 한 ${kind === 'review' ? '리뷰' : '댓글'} ${counts.byKind[kind]}개` : ' '}
        action={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" loading={collecting} onClick={collectNow}>
              {!collecting && <RefreshCw className="size-4" />} {kind === 'review' ? '리뷰' : '댓글'} 가져오기
            </Button>
            {status === 'todo' &&
              bulkable.length > 1 &&
              (bulk ? (
                <Button variant="secondary" size="sm" onClick={() => (setBulk(false), setPicked(new Set()))}>
                  <X className="size-4" /> 취소
                </Button>
              ) : (
                <Button variant="soft" size="sm" onClick={() => (setBulk(true), setPicked(new Set(bulkable.map((i) => i.id))))}>
                  <CheckCheck className="size-4" /> 긍정 한 번에
                </Button>
              ))}
          </div>
        }
      />

      {/* 거르기 */}
      <div className="sticky top-[calc(56px+var(--lite-safe-top,env(safe-area-inset-top)))] z-20 -mx-4 mb-3 bg-canvas/90 px-4 pt-1 pb-3 backdrop-blur-xl lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:pt-0 lg:backdrop-blur-none">
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            value={status}
            onChange={(v) => (setStatus(v), setSelId(null))}
            options={[
              { value: 'todo', label: '답할 것', count: counts?.byKind[kind] },
              { value: 'done', label: '답한 것' },
              { value: 'all', label: '전체' },
            ]}
          />
          <div className="relative ml-auto hidden w-64 lg:block">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="내용 · 작성자 검색" className="h-10 pl-9 text-sm" />
          </div>
        </div>
        <div className="scrollbar-none mt-2.5 -mx-4 flex gap-1.5 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <Chip active={channel === 'all'} onClick={() => setChannel('all')}>
            모든 채널
          </Chip>
          {channels.map((c) => (
            <Chip key={c} active={channel === c} onClick={() => setChannel(c)}>
              <ChannelIcon channel={c} size={16} />
              {CHANNELS[c].short}
              {!!counts?.byChannel[c] && <span className="text-[11px] opacity-70">{counts.byChannel[c]}</span>}
            </Chip>
          ))}
          <span className="mx-1 w-px shrink-0 bg-line" />
          {SENT.map((s) => (
            <Chip key={s.value} active={sentiment === s.value} onClick={() => setSentiment(s.value)}>
              {s.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(340px,420px)_1fr] lg:gap-6">
        {/* 목록 */}
        <Card className="overflow-hidden lg:sticky lg:top-6 lg:max-h-[calc(100dvh-220px)] lg:overflow-y-auto">
          {q.loading ? (
            <div className="flex flex-col gap-3 p-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          ) : !items?.length ? (
            <Empty
              icon={<InboxIcon className="size-7" />}
              title={status === 'todo' ? '밀린 답글이 없어요 🎉' : kind === 'review' ? '리뷰가 없어요' : '댓글이 없어요'}
              sub={
                status === 'todo'
                  ? kind === 'review'
                    ? '새 리뷰가 오면 AI 가 사장님 말투로 답글을 써 둘게요.'
                    : '인스타 · 스레드 게시물에 달린 댓글이 여기에 모여요.'
                  : '거르기를 바꿔 보세요.'
              }
            />
          ) : (
            <div className="divide-y divide-line">
              {items.map((it) => (
                <InboxRow
                  key={it.id}
                  item={it}
                  active={desktop && it.id === selId}
                  onClick={() => setSelId(it.id)}
                  selectable={bulk && bulkable.some((b) => b.id === it.id)}
                  selected={picked.has(it.id)}
                  onSelect={() =>
                    setPicked((p) => {
                      const n = new Set(p);
                      if (n.has(it.id)) n.delete(it.id);
                      else n.add(it.id);
                      return n;
                    })
                  }
                />
              ))}
            </div>
          )}
        </Card>

        {/* 상세 (PC) */}
        <div className="hidden lg:block">
          {sel ? (
            <Card className="p-6">
              <ReplyPanel item={sel} onDone={next} />
            </Card>
          ) : (
            <Card>
              <Empty icon={<MousePointerClick className="size-7" />} title="왼쪽에서 리뷰를 골라 주세요" sub="AI 가 써 둔 초안을 고르고, 고쳐서 바로 등록할 수 있어요." />
            </Card>
          )}
        </div>
      </div>

      {/* 상세 (휴대폰) */}
      {!desktop && (
        <Sheet open={!!sel} onClose={() => setSelId(null)} full title={sel ? `${CHANNELS[sel.channel].short} ${sel.kind === 'review' ? '리뷰' : '댓글'}` : ''}>
          {sel && (
            <div className="pt-4">
              <ReplyPanel item={sel} onDone={next} />
            </div>
          )}
        </Sheet>
      )}

      {/* 한 번에 등록 */}
      {bulk && (
        <div className="fixed inset-x-0 bottom-[calc(70px+var(--lite-safe-bottom,env(safe-area-inset-bottom)))] z-40 px-4 lg:bottom-6 lg:left-[248px]">
          <div className="mx-auto flex max-w-lg animate-pop-in items-center gap-3 rounded-2xl bg-[#1d2027] p-3 pl-5 text-white shadow-pop">
            <span className="flex-1 text-sm font-semibold">{picked.size}개 선택 · 첫 번째 초안으로</span>
            <Button size="md" disabled={!picked.size} onClick={() => setBulkConfirm(true)}>
              등록하기
            </Button>
          </div>
        </div>
      )}
      <Sheet
        open={bulkConfirm}
        onClose={() => setBulkConfirm(false)}
        title={`긍정 리뷰 ${picked.size}개에 답글을 달까요?`}
        size="sm"
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" size="lg" onClick={() => setBulkConfirm(false)}>
              취소
            </Button>
            <Button size="lg" block onClick={doBulk}>
              등록
            </Button>
          </div>
        }
      >
        <p className="text-sm leading-relaxed text-ink-2">
          각 리뷰의 첫 번째 AI 초안으로 등록해요. 네이버 · 배달앱 답글은 맥미니가 차례로 올려서 몇 분 걸릴 수 있어요.
        </p>
        <div className="mt-4 flex flex-col gap-2">
          {items
            ?.filter((i) => picked.has(i.id))
            .slice(0, 4)
            .map((i: InboxItem) => (
              <div key={i.id} className={cn('rounded-xl bg-muted p-3 text-[13px] text-ink-2')}>
                <span className="font-semibold text-ink">{i.author}</span> · {i.drafts[0]}
              </div>
            ))}
        </div>
      </Sheet>
    </div>
  );
}
