'use client';

import { isPaidPlan, num, type HomeTask } from '@lite/shared';
import { BarChart, Card, CardHeader, Skeleton, StatTile, cn } from '@lite/ui';
import { AlertTriangle, ChevronRight, Heart, Link2, MessageCircleWarning, MessagesSquare, PenSquare, Sparkles, Star, ThumbsDown, ThumbsUp, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { InboxPreview } from '@/components/inbox-preview';
import { SetupGuide } from '@/components/setup-guide';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useQuery } from '@/lib/query';

const TASK_ICON: Record<HomeTask['kind'], { icon: typeof Heart; cls: string }> = {
  reply_neg: { icon: MessageCircleWarning, cls: 'bg-bad-soft text-bad' },
  reply: { icon: Sparkles, cls: 'bg-brand-soft text-brand' },
  post: { icon: PenSquare, cls: 'bg-info-soft text-info' },
  connect: { icon: Link2, cls: 'bg-warn-soft text-warn' },
  challenge: { icon: AlertTriangle, cls: 'bg-warn-soft text-warn' },
  billing: { icon: AlertTriangle, cls: 'bg-bad-soft text-bad' },
};

/** 시간대 인사. 서버(빌드 때 · UTC)와 휴대폰 시간이 달라 화면이 어긋나지 않게, 화면에 뜬 뒤에 고른다 */
function useGreet() {
  const [g, setG] = useState('');
  useEffect(() => {
    const h = new Date().getHours();
    setG(h < 11 ? '좋은 아침이에요' : h < 17 ? '오늘도 힘내세요' : '오늘 하루 고생 많으셨어요');
  }, []);
  return g;
}

export default function HomePage() {
  const { me } = useApp();
  if (!me) return null;
  // 처음 시작 튜토리얼을 마치기 전에는 안내만
  if (me.setup && !me.setup.done) return <SetupGuide setup={me.setup} />;
  return <Dashboard />;
}

function Dashboard() {
  const { me, storeId } = useApp();
  const greet = useGreet();
  const paid = isPaidPlan(me?.subscription?.plan) || me?.role === 'OPERATOR';
  const q = useQuery(storeId && paid ? `home:${storeId}` : null, () => api.home(storeId!));
  const h = q.data;

  return (
    <div>
      <div className="mb-5 pt-2 lg:mb-7 lg:pt-0">
        <p className="text-sm font-medium text-ink-3">{greet && `${greet}, `}{me?.name ?? '사장'}님</p>
        <h1 className="mt-1 text-[26px] leading-tight font-extrabold tracking-tight lg:text-[28px]">
          {h ? (
            h.todo > 0 ? (
              <>
                답할 리뷰 · 댓글이 <span className="text-brand">{h.todo}개</span> 있어요
              </>
            ) : (
              '밀린 답글이 없어요 👏'
            )
          ) : (
            <Skeleton className="h-8 w-64" />
          )}
        </h1>
      </div>

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        {/* 할 일 */}
        <div className="flex flex-col gap-4 lg:col-span-2 lg:gap-6">
          <Card className="overflow-hidden">
            <CardHeader title="오늘 할 일" sub="AI 가 먼저 정리해 뒀어요" />
            <div className="mt-2 flex flex-col pb-2">
              {!h
                ? [0, 1, 2].map((i) => <Skeleton key={i} className="mx-5 my-2 h-14" />)
                : h.tasks.map((t) => {
                    const I = TASK_ICON[t.kind];
                    return (
                      <Link key={t.id} href={t.href} className="flex items-center gap-3.5 px-5 py-3 transition hover:bg-muted/60 active:bg-muted">
                        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', I.cls)}>
                          <I.icon className="size-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-semibold">{t.title}</span>
                          <span className="block truncate text-[13px] text-ink-3">{t.detail}</span>
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-ink-3" />
                      </Link>
                    );
                  })}
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <StatTile
              label="별점"
              icon={<Star className="size-3.5" />}
              value={h?.rating.value?.toFixed(2) ?? '-'}
              delta={h?.rating.delta7d}
              deltaLabel="지난주보다"
              trend={h?.week.map((w) => w.rating)}
            />
            <StatTile label="새 리뷰 (7일)" icon={<MessagesSquare className="size-3.5" />} value={num(h?.reviews7d)} unit="개" delta={h?.reviewsDelta} deltaLabel="지난주보다" trend={h?.week.map((w) => w.reviews)} />
            <StatTile label="불만 리뷰" icon={<ThumbsDown className="size-3.5" />} value={num(h?.todoNeg)} unit="개" />
            <StatTile label="인스타 팔로워" icon={<Users className="size-3.5" />} value={num(h?.followers.value)} delta={h?.followers.delta7d} deltaLabel="7일" />
          </div>

          <InboxPreview />
        </div>

        {/* 오른쪽 */}
        <div className="flex flex-col gap-4 lg:gap-6">
          <Card>
            <CardHeader title="이번 주 리뷰" sub="날짜별 새 리뷰 수" />
            <div className="px-5 pt-4 pb-5">
              {h ? (
                <BarChart
                  height={140}
                  data={h.week.map((w) => {
                    const d = new Date(w.date);
                    return { label: '일월화수목금토'[d.getDay()], sub: d.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric', weekday: 'short' }), value: w.reviews };
                  })}
                  format={(v) => `${v}개`}
                />
              ) : (
                <Skeleton className="h-36" />
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="손님들이 말하는 우리 가게" sub="최근 리뷰 AI 요약" action={<Link href="/insights" className="text-[13px] font-semibold text-brand">자세히</Link>} />
            <div className="flex flex-col gap-4 px-5 pt-4 pb-5">
              <Highlight icon={<ThumbsUp className="size-4" />} tone="ok" title="칭찬" items={h?.highlights.praise} />
              <Highlight icon={<ThumbsDown className="size-4" />} tone="bad" title="아쉬운 점" items={h?.highlights.complaints} />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Highlight({ icon, title, items, tone }: { icon: React.ReactNode; title: string; items?: string[]; tone: 'ok' | 'bad' }) {
  return (
    <div>
      <p className={cn('mb-2 flex items-center gap-1.5 text-[13px] font-bold', tone === 'ok' ? 'text-ok' : 'text-bad')}>
        {icon}
        {title}
      </p>
      {!items ? (
        <Skeleton className="h-16" />
      ) : (
        <ul className="flex flex-col gap-1.5">
          {items.map((t) => (
            <li key={t} className="flex gap-2 text-sm leading-relaxed text-ink-2">
              <span className="mt-2 size-1 shrink-0 rounded-full bg-ink-3" />
              {t}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
