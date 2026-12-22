'use client';

import { ago, num, POST_CHANNEL_LABEL, type Post } from '@lite/shared';
import { Badge, Button, Card, Empty, Segmented, Sheet, Skeleton, useToast } from '@lite/ui';
import { CalendarClock, Eye, Heart, ImagePlus, MessageCircle, Plus, RotateCw, Sparkles, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { invalidate, useQuery } from '@/lib/query';

const STATUS: Record<Post['status'], { label: string; tone: 'neutral' | 'brand' | 'ok' | 'warn' | 'bad' | 'info' }> = {
  draft: { label: '임시 저장', tone: 'neutral' },
  scheduled: { label: '예약됨', tone: 'brand' },
  publishing: { label: '올리는 중', tone: 'info' },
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
          <Button className="hidden lg:inline-flex" onClick={() => router.push('/posts/new')}>
            <Sparkles className="size-4" /> AI 게시글 만들기
          </Button>
        }
      />

      <Link href="/posts/new" className="mb-5 flex items-center gap-4 rounded-2xl bg-gradient-to-br from-brand to-[#8b5cf6] p-5 text-white shadow-card lg:hidden">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-white/20">
          <ImagePlus className="size-6" />
        </span>
        <span className="flex-1">
          <span className="block text-[16px] font-bold">사진 한 장이면 충분해요</span>
          <span className="block text-[13px] opacity-85">AI 가 캡션 · 해시태그를 3가지로 써 드려요</span>
        </span>
      </Link>

      <Segmented
        className="mb-4"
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
        <Card>
          <Empty icon={<CalendarClock className="size-7" />} title="아직 게시물이 없어요" sub="오늘의 메뉴 사진 한 장으로 시작해 보세요." action={<Button onClick={() => router.push('/posts/new')}>게시글 만들기</Button>} />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:gap-4 xl:grid-cols-4">
          {posts.map((p) => (
            <button key={p.id} onClick={() => setOpen(p)} className="group overflow-hidden rounded-2xl bg-card text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
              <div className="relative aspect-[4/5] bg-muted">
                {p.media[0] && <Thumb m={p.media[0]} className="size-full object-cover" />}
                <Badge tone={STATUS[p.status].tone} className="absolute top-2 left-2 shadow-sm">
                  {STATUS[p.status].label}
                </Badge>
                <RenderBadge p={p} className="absolute bottom-2 left-2 shadow-sm" />
              </div>
              <div className="p-3">
                <p className="line-clamp-2 text-[13px] leading-snug font-medium">{p.caption.split('\n')[0]}</p>
                <p className="mt-1.5 text-[11px] text-ink-3">{when(p)}</p>
                {p.stats && (
                  <div className="mt-2 flex gap-3 text-[11px] text-ink-2">
                    <span className="inline-flex items-center gap-1"><Heart className="size-3" />{num(p.stats.likes)}</span>
                    <span className="inline-flex items-center gap-1"><MessageCircle className="size-3" />{num(p.stats.comments)}</span>
                    <span className="inline-flex items-center gap-1"><Eye className="size-3" />{num(p.stats.reach)}</span>
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      <Link
        href="/posts/new"
        aria-label="게시글 만들기"
        className="fixed right-5 bottom-[calc(80px+var(--lite-safe-bottom,env(safe-area-inset-bottom)))] z-30 flex size-14 items-center justify-center rounded-full bg-brand text-white shadow-pop active:scale-95 lg:hidden"
      >
        <Plus className="size-7" />
      </Link>

      <Sheet open={!!open} onClose={() => setOpen(null)} title="게시물" size="lg">
        {open && (
          <div className="flex flex-col gap-4 lg:flex-row">
            {open.media[0] && <Thumb m={open.media[0]} controls className="aspect-[4/5] w-full rounded-2xl object-cover lg:w-64" />}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap gap-1.5">
                <Badge tone={STATUS[open.status].tone}>{STATUS[open.status].label}</Badge>
                {open.channels.map((c) => (
                  <Badge key={c}>{POST_CHANNEL_LABEL[c]}</Badge>
                ))}
              </div>
              <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-wrap">{open.caption}</p>
              <p className="mt-2 text-sm text-info">{open.hashtags.map((h) => `#${h}`).join(' ')}</p>
              <p className="mt-3 text-xs text-ink-3">{when(open)}</p>
              {/* 올린 곳마다 결과: 게시됨(링크) · 실패 · 건너뜀(이유) */}
              <ul className="mt-3 divide-y divide-line rounded-xl border border-line text-[13px]">
                {open.targets.map((t) => (
                  <li key={t.channel} className="flex flex-col gap-1 px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{POST_CHANNEL_LABEL[t.channel]}</span>
                      <span className="flex items-center gap-2">
                        {t.url && (
                          <a href={t.url} target="_blank" rel="noreferrer" className="font-semibold text-brand">
                            보기
                          </a>
                        )}
                        <Badge tone={TARGET[t.status].tone}>{TARGET[t.status].label}</Badge>
                      </span>
                    </div>
                    {t.error && <p className="whitespace-pre-wrap text-bad">{t.error}</p>}
                  </li>
                ))}
              </ul>
              {(open.status === 'failed' || open.status === 'partial') && (
                <Button
                  className="mt-5"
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
                  <RotateCw className="size-4" /> 다시 올리기
                </Button>
              )}
              {(open.status === 'failed' || open.status === 'canceled') && (
                <Button
                  variant="outline"
                  className="mt-5 ml-2"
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
                  <Trash2 className="size-4" /> 삭제
                </Button>
              )}
              {open.status === 'scheduled' && (
                <Button
                  variant="outline"
                  className="mt-5"
                  onClick={async () => {
                    await api.deletePost(open.id);
                    invalidate(`posts:${storeId}`);
                    setOpen(null);
                    toast('예약을 취소했어요');
                  }}
                >
                  <Trash2 className="size-4" /> 예약 취소
                </Button>
              )}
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
