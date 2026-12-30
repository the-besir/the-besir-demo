'use client';

import { ago, num, POST_CHANNEL_LABEL, type Post } from '@lite/shared';
import { ExternalLink, Badge, Button, Empty, Segmented, Sheet, Skeleton, useToast, CalendarClock, Eye, Heart, MessageCircle, RotateCw, Sparkles, Trash } from '@lite/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PostDraftBar } from '@/components/post-draft-bar';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { invalidate, useQuery } from '@/lib/query';

const STATUS: Record<Post['status'], { label: string; tone: 'neutral' | 'brand' | 'ok' | 'warn' | 'bad' | 'info' }> = {
  draft: { label: '임시 저장', tone: 'neutral' },
  scheduled: { label: '예약됨', tone: 'info' },
  publishing: { label: '올리는 중', tone: 'neutral' },
  done: { label: '게시됨', tone: 'ok' },
  partial: { label: '일부 실패', tone: 'warn' },
  failed: { label: '실패', tone: 'bad' },
  canceled: { label: '취소', tone: 'neutral' },
};

const TARGET: Record<Post['targets'][number]['status'], { label: string; tone: 'neutral' | 'ok' | 'bad' | 'info' | 'warn' }> = {
  pending: { label: '올리는 중', tone: 'info' },
  done: { label: '게시됨', tone: 'ok' },
  failed: { label: '실패', tone: 'bad' },
  skipped: { label: '건너뜀', tone: 'warn' },
};

function when(p: Post) {
  if (p.status === 'scheduled' && p.scheduledAt)
    return new Date(p.scheduledAt).toLocaleString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit' }) + ' 예약';
  return ago(p.createdAt);
}

export default function PostsPage() {
  const { storeId } = useApp();
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<'all' | 'scheduled' | 'done'>('all');
  const [open, setOpen] = useState<Post | null>(null);
  const [retrying, setRetrying] = useState(false);
  const q = useQuery(storeId ? `posts:${storeId}` : null, () => api.posts(storeId!), { refreshMs: 10_000 });
  // 열어 둔 게시물도 목록이 새로 오면 같이 바꾼다 (다시 올리기 결과가 보이게)
  useEffect(() => {
    setOpen((o) => (o ? (q.data?.find((p) => p.id === o.id) ?? o) : o));
  }, [q.data]);
  const posts = (q.data ?? []).filter((p) => tab === 'all' || (tab === 'scheduled' ? p.status === 'scheduled' : p.status !== 'scheduled'));
  const scheduled = (q.data ?? []).filter((p) => p.status === 'scheduled').length;

  return (
    <div>
      <PageHeader
        title="게시물"
        sub="인스타그램 · 스레드에 올린 글과 예약"
        action={
          <div className="hidden lg:block">
            <Button onClick={() => router.push('/posts/new')}>
              <Sparkles className="size-5" /> 게시글 만들기
            </Button>
          </div>
        }
      />

      <PostDraftBar canClear className="mb-5" />

      {/* 휴대폰: 만들기 안내 + 버튼 한 덩어리 */}
      <div className="lt-box mb-5 lg:hidden">
        <p className="text-lg font-semibold">사진 한 장이면 충분해요</p>
        <p className="mt-1 text-sm text-ink-2">더비서가 글과 해시태그를 3가지로 써 드려요</p>
        <Button size="lg" block className="mt-4" onClick={() => router.push('/posts/new')}>
          <Sparkles className="size-5" /> 게시글 만들기
        </Button>
      </div>

      <Segmented
        full
        className="mb-4 lg:inline-flex"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'all', label: '전체' },
          { value: 'scheduled', label: '예약', count: scheduled },
          { value: 'done', label: '게시됨' },
        ]}
      />

      {q.loading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="aspect-[4/5] rounded-2xl" />
          ))}
        </div>
      ) : !posts.length ? (
        <Empty icon={<CalendarClock className="size-8" />} title="아직 게시물이 없어요" sub="오늘의 메뉴 사진 한 장으로 시작해 보세요." />
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 lg:gap-x-5 lg:gap-y-8 xl:grid-cols-4">
          {posts.map((p) => (
            <button key={p.id} onClick={() => setOpen(p)} className="group flex min-w-0 flex-col text-left">
              <span className="block aspect-[4/5] w-full overflow-hidden rounded-2xl bg-muted">{p.media[0] && <Thumb m={p.media[0]} className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" />}</span>
              <span className="mt-3 flex flex-wrap items-center gap-2">
                <Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge>
                <RenderBadge p={p} />
              </span>
              <span className="mt-2 line-clamp-2 text-sm font-medium">{p.caption.split('\n')[0]}</span>
              <span className="mt-1 block text-xs text-ink-2">{when(p)}</span>
              {p.stats && (
                <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-2 tabular">
                  <span className="inline-flex items-center gap-1">
                    <Heart className="size-4" aria-label="좋아요" />
                    {num(p.stats.likes)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="size-4" aria-label="댓글" />
                    {num(p.stats.comments)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Eye className="size-4" aria-label="본 사람" />
                    {num(p.stats.reach)}
                  </span>
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      <Sheet open={!!open} onClose={() => setOpen(null)} title="게시물" size="lg">
        {open && (
          <div className="flex flex-col gap-5 lg:flex-row lg:gap-6">
            {open.media[0] && <Thumb m={open.media[0]} controls className="aspect-[4/5] w-full rounded-2xl object-cover lg:w-64 lg:self-start" />}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap gap-2">
                <Badge tone={STATUS[open.status].tone}>{STATUS[open.status].label}</Badge>
                {open.channels.map((c) => (
                  <Badge key={c}>{POST_CHANNEL_LABEL[c]}</Badge>
                ))}
              </div>
              <p className="mt-3 text-base whitespace-pre-wrap">{open.caption}</p>
              <p className="mt-2 text-sm text-info">{open.hashtags.map((h) => `#${h}`).join(' ')}</p>
              <p className="mt-3 text-xs text-ink-2">{when(open)}</p>
              {/* 올린 곳마다 결과: 게시됨(링크) · 실패 · 건너뜀(이유) */}
              <ul className="mt-5 divide-y divide-line border-y border-line text-sm">
                {open.targets.map((t) => (
                  <li key={t.channel} className="flex flex-col gap-1 py-3">
                    <div className="flex min-h-7 items-center gap-2">
                      <span className="font-medium">{POST_CHANNEL_LABEL[t.channel]}</span>
                      <Badge tone={TARGET[t.status].tone}>{TARGET[t.status].label}</Badge>
                      {t.url && (
                        <a href={t.url} target="_blank" rel="noreferrer" className="relative ml-auto flex h-7 items-center gap-1 pl-2 text-label font-medium text-ink-2 after:absolute after:-inset-2 hover:text-ink">
                          보기 <ExternalLink className="size-4" />
                        </a>
                      )}
                    </div>
                    {t.error && <p className="text-label whitespace-pre-wrap text-bad">{t.error}</p>}
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex gap-2 empty:hidden">
                {(open.status === 'failed' || open.status === 'canceled') && (
                  <Button
                    variant="dangerSoft"
                    onClick={async () => {
                      if (!confirm('이 게시물을 지울까요? 사진 · 영상도 같이 지워져요.')) return;
                      try {
                        await api.deletePost(open.id);
                        invalidate(`posts:${storeId}`);
                        setOpen(null);
                        toast('게시물을 지웠어요');
                      } catch (e) {
                        toast((e as Error).message || '지우지 못했어요', { tone: 'bad' });
                      }
                    }}
                  >
                    <Trash className="size-5" /> 지우기
                  </Button>
                )}
                {(open.status === 'failed' || open.status === 'partial') && (
                  <Button
                    loading={retrying}
                    onClick={async () => {
                      setRetrying(true);
                      try {
                        setOpen(await api.retryPost(open.id));
                        invalidate(`posts:${storeId}`);
                        toast(open.status === 'partial' ? '실패한 곳에만 다시 올리고 있어요' : '다시 올리고 있어요');
                      } catch (e) {
                        toast((e as Error).message || '다시 올리지 못했어요', { tone: 'bad' });
                      } finally {
                        setRetrying(false);
                      }
                    }}
                  >
                    {!retrying && <RotateCw className="size-5" />} 다시 올리기
                  </Button>
                )}
                {open.status === 'scheduled' && (
                  <Button
                    variant="dangerSoft"
                    onClick={async () => {
                      await api.deletePost(open.id);
                      invalidate(`posts:${storeId}`);
                      setOpen(null);
                      toast('예약을 취소했어요');
                    }}
                  >
                    <Trash className="size-5" /> 예약 취소
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

/** 게시물 첫 사진 · 영상 */
function Thumb({ m, className, controls }: { m: Post['media'][number]; className?: string; controls?: boolean }) {
  if (m.kind === 'video') return <video src={m.url} className={className} muted playsInline controls={controls} preload="metadata" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={m.url} alt="" className={className} />;
}

/** 영상에 템플릿을 입히는 중이거나 실패했을 때 */
function RenderBadge({ p, className }: { p: Post; className?: string }) {
  const r = p.media.some((m) => m.render === 'failed') ? 'failed' : p.media.some((m) => m.render === 'pending') ? 'pending' : null;
  if (!r) return null;
  return (
    <Badge tone={r === 'failed' ? 'bad' : 'info'} className={className}>
      {r === 'failed' ? '영상 만들기 실패' : '영상 만드는 중'}
    </Badge>
  );
}
