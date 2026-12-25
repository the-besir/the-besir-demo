'use client';

import { CHANNELS, type InboxChannel, type InboxItem, type InboxQuery, type Sentiment } from '@lite/shared';
import { CheckBox, Stars, Button, ChannelIcon, Chip, Empty, Input, Segmented, Sheet, Skeleton, useToast, CheckCheck, InboxIcon, Refresh, Search } from '@lite/ui';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { InboxFeed } from '@/components/inbox-feed';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { invalidate, useQuery } from '@/lib/query';

/** 리뷰함(네이버 · 배달앱 리뷰) · 댓글함(인스타 · 스레드 댓글). 답 안 한 것이 먼저 보인다 */
export function InboxView({ kind }: { kind: 'review' | 'comment' }) {
  return (
    <Suspense>
      <Inbox kind={kind} />
    </Suspense>
  );
}

const KIND_CHANNELS: Record<'review' | 'comment', InboxChannel[]> = { review: ['naver', 'bm', 'cpe', 'ygy', 'bdtg', 'ddg'], comment: ['ig', 'th'] };

/** 거르기 칩: 다시 누르면 풀린다 */
const SENT: { value: Sentiment; label: string }[] = [
  { value: 'neg', label: '부정' },
  { value: 'mix', label: '아쉬움' },
  { value: 'pos', label: '긍정' },
];

function Inbox({ kind }: { kind: 'review' | 'comment' }) {
  const { storeId } = useApp();
  const what = kind === 'review' ? '리뷰' : '댓글';
  const sp = useSearchParams();
  const router = useRouter();
  const toast = useToast();

  const [status, setStatus] = useState<'todo' | 'done' | 'all'>((sp.get('status') as 'todo') ?? 'todo');
  const [channel, setChannel] = useState<InboxChannel | 'all'>((sp.get('channel') as InboxChannel) ?? 'all');
  const [sentiment, setSentiment] = useState<Sentiment | 'all'>((sp.get('sentiment') as Sentiment) ?? 'all');
  const [search, setSearch] = useState('');
  const focusId = sp.get('id');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState(false);
  const [collecting, setCollecting] = useState(false);

  async function collectNow() {
    setCollecting(true);
    try {
      const r = await api.collectNow(storeId!, kind);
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

  // 거르기 칩 옆 숫자: 반응으로 거르기 전 목록에서 센다
  const baseQuery: InboxQuery = { ...query, sentiment: 'all' };
  const base = useQuery(storeId ? `inbox:${storeId}:${JSON.stringify(baseQuery)}` : null, () => api.inbox(storeId!, baseQuery)).data?.items;
  const bySent = (v: Sentiment) => base?.filter((i) => i.ai.sentiment === v).length ?? 0;

  const channels = useMemo(() => {
    const have = (Object.keys(counts?.byChannel ?? {}) as InboxChannel[]).filter((c) => (kind === 'comment') === (CHANNELS[c].auth === 'oauth'));
    // 댓글함은 인스타 · 스레드를 늘 같이 보여 준다 (한쪽에 아직 댓글이 없어도)
    if (kind === 'comment') return KIND_CHANNELS.comment;
    return KIND_CHANNELS.review.filter((c) => have.includes(c));
  }, [counts, kind]);
  const bulkable = base?.filter((i) => i.reply.status === 'ready' && i.ai.sentiment === 'pos' && i.drafts.length > 0) ?? [];

  async function doBulk() {
    const ids = [...picked];
    await api.bulkReply(storeId!, ids);
    toast(`${ids.length}개 답글 등록을 맡겼어요`, { tone: 'ok' });
    setBulk(false);
    invalidate(`inbox:${storeId}`);
    invalidate(`home:${storeId}`);
  }

  const canBulk = status === 'todo' && bulkable.length > 1;
  const openBulk = () => (setPicked(new Set(bulkable.map((i) => i.id))), setBulk(true));
  const togglePick = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (!n.delete(id)) n.add(id);
      return n;
    });

  const list = q.loading ? (
    <div className="flex flex-col gap-3 py-3 lg:p-3">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-56" />
      ))}
    </div>
  ) : !items?.length ? (
    <Empty
      icon={<InboxIcon className="size-8" />}
      title={status === 'todo' ? '밀린 답글이 없어요' : kind === 'review' ? '리뷰가 없어요' : '댓글이 없어요'}
      sub={
        status === 'todo'
          ? kind === 'review'
            ? '새 리뷰가 오면 더비서가 사장님 말투로 답글을 써 둘게요.'
            : '인스타 · 스레드 게시물에 달린 댓글이 여기에 모여요.'
          : '거르기를 바꿔 보세요.'
      }
    />
  ) : null;

  return (
    <div>
      <PageHeader
        title={kind === 'review' ? '리뷰함' : '댓글함'}
        sub={counts ? `답 안 한 ${what} ${counts.byKind[kind]}개` : ' '}
        action={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="md" loading={collecting} onClick={collectNow}>
              {!collecting && <Refresh className="size-5" />} {what} 가져오기
            </Button>
            {canBulk && (
              <Button variant="secondary" size="md" className="lg:hidden" onClick={openBulk}>
                <CheckCheck className="size-5" /> 긍정 {bulkable.length}개 한 번에
              </Button>
            )}
          </div>
        }
      />

      {/* 거르기: PC 는 한 줄 */}
      <div className="sticky top-[calc(56px+var(--lite-safe-top,env(safe-area-inset-top,0px)))] z-20 -mx-4 bg-canvas px-4 pt-1 pb-3 lg:static lg:mx-0 lg:mb-5 lg:flex lg:items-center lg:gap-4 lg:p-0">
        <Segmented
          className="w-full lg:w-auto"
          full
          value={status}
          onChange={(v) => setStatus(v)}
          options={[
            { value: 'todo', label: '답할 것', count: counts?.byKind[kind] },
            { value: 'done', label: '답한 것' },
            { value: 'all', label: '전체' },
          ]}
        />
        <div className="scrollbar-none -mx-4 mt-3 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto px-4 lg:m-0 lg:px-0">
          {/* 채널이 하나뿐이면 거를 것이 없으니 숨긴다 */}
          {channels.length > 1 && (
            <>
              {channels.map((c) => (
                <Chip key={c} active={channel === c} onClick={() => setChannel(channel === c ? 'all' : c)} className="pl-3">
                  <ChannelIcon channel={c} size={20} />
                  {CHANNELS[c].short}
                  {!!counts?.byChannel[c] && <span className="tabular opacity-70">{counts.byChannel[c]}</span>}
                </Chip>
              ))}
              <span className="mx-1 h-5 w-px shrink-0 bg-line-strong" />
            </>
          )}
          {SENT.map((s) => (
            <Chip key={s.value} active={sentiment === s.value} onClick={() => setSentiment(sentiment === s.value ? 'all' : s.value)}>
              {s.label}
              {bySent(s.value) > 0 && <span className="tabular opacity-70">{bySent(s.value)}</span>}
            </Chip>
          ))}
        </div>
        <div className="relative hidden w-64 shrink-0 lg:block">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-2" />
          <Input inputSize="md" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="내용 · 작성자 검색" className="pl-10" />
        </div>
      </div>

      {/* 리뷰마다 답글이 붙은 목록 + 오른쪽 요약 (PC) */}
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-5">
          <div className="min-w-0">{list ?? <InboxFeed items={items!} focusId={focusId} />}</div>
          <aside className="lt-box sticky top-6 hidden lg:block">
            <p className="text-label text-ink-2">답할 {what}</p>
            <p className="mt-1 flex items-baseline gap-1">
              <span className="text-4xl tracking-[-0.96px] tabular">{counts?.byKind[kind] ?? '-'}</span>
              <span className="text-lg">개</span>
            </p>
            {canBulk ? (
              <div className="mt-5 border-t border-line pt-5">
                <p className="text-base font-semibold">긍정 {what} {bulkable.length}개</p>
                <p className="mt-1 text-label font-normal text-ink-2">첫 번째 초안으로 한 번에 올려요</p>
                <Button size="lg" block className="mt-4" onClick={openBulk}>
                  <CheckCheck className="size-5" /> 한 번에 등록
                </Button>
              </div>
            ) : (
              <p className="mt-4 border-t border-line pt-4 text-label font-normal text-ink-2">초안을 읽고 등록만 누르면 돼요</p>
            )}
          </aside>
        </div>

      {/* 한 번에 등록: 답글을 훑어보고 뺄 것만 뺀다 */}
      <Sheet
        open={bulk}
        onClose={() => setBulk(false)}
        title={`긍정 ${what} 한 번에 답하기`}
        size="sm"
        footer={
          <Button size="lg" block onClick={doBulk} disabled={!picked.size}>
            {picked.size}개 등록
          </Button>
        }
      >
        <p className="text-sm text-ink-2">첫 번째 초안으로 등록해요. 차례로 올라가서 몇 분 걸릴 수 있어요.</p>
        <div className="mt-4 flex flex-col gap-2">
          {bulkable.map((i: InboxItem) => (
            <button key={i.id} type="button" role="checkbox" aria-checked={picked.has(i.id)} onClick={() => togglePick(i.id)} className="flex items-start gap-3 rounded-2xl bg-tile p-4 text-left hover:bg-tile-hover">
              <CheckBox on={picked.has(i.id)} className="mt-0.5" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-base font-semibold">{i.author ?? '손님'}</span>
                  <Stars value={i.rating} size={16} />
                </span>
                <span className="mt-1 line-clamp-1 text-label font-normal text-ink-2">{i.body}</span>
                <span className="mt-2 line-clamp-3 text-sm">{i.drafts[0]}</span>
              </span>
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
