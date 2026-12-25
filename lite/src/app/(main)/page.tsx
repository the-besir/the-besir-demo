'use client';

import { isPaidPlan, man, num, type HomeTask } from '@lite/shared';
import { Button, IconTile, ImagePlus, Badge, BarChart, Card, CardHeader, Skeleton, StatTile, cn, type LiteIcon, AlertTriangle, ChevronRight, LinkIcon, MessageWarning, Sparkles } from '@lite/ui';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { InboxPreview } from '@/components/inbox-preview';
import { MoreLink } from '@/components/more-link';
import { SetupGuide } from '@/components/setup-guide';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useQuery } from '@/lib/query';

const TASK_ICON: Record<HomeTask['kind'], { icon: LiteIcon; tone: 'bad' | 'brand' | 'info' | 'warn' }> = {
  reply_neg: { icon: MessageWarning, tone: 'bad' },
  reply: { icon: Sparkles, tone: 'brand' },
  post: { icon: ImagePlus, tone: 'info' },
  connect: { icon: LinkIcon, tone: 'warn' },
  challenge: { icon: AlertTriangle, tone: 'warn' },
  billing: { icon: AlertTriangle, tone: 'bad' },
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
  const router = useRouter();
  const counts = useQuery(storeId && paid ? `inbox:${storeId}:counts` : null, () => api.inbox(storeId!, { status: 'todo' }).then((r) => r.counts));
  const [today, setToday] = useState('');
  useEffect(() => setToday(new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' })), []);

  return (
    <div>
      <div className="mb-5 pt-2 lg:mb-8 lg:pt-0">
        <h1 className="min-h-8 text-2xl lg:min-h-10 lg:text-3xl">
          {greet && `${greet}, `}
          {me?.name ?? '사장'}님
        </h1>
        <p className="mt-1 min-h-5 text-label text-ink-2">{today}</p>
      </div>

      {/* 맨 위 핵심: 답할 것 큰 숫자 + 오늘 할 일 */}
      <section className="lt-hero lg:mb-5">
        <div className="lt-hero-main flex flex-col">
          <p className="text-label text-ink-2">답할 리뷰 · 댓글</p>
          {h ? (
            <p className="mt-1 flex items-baseline gap-1">
              <span className="text-4xl tracking-[-0.96px] tabular">{h.todo}</span>
              <span className="text-lg">개</span>
            </p>
          ) : (
            <Skeleton className="mt-1 h-14 w-24" />
          )}
          <dl className="mt-4 divide-y divide-line border-t border-line text-sm">
            <HeroRow label="리뷰" value={counts.data?.byKind.review} href="/inbox" />
            <HeroRow label="댓글" value={counts.data?.byKind.comment} href="/comments" />
            <HeroRow label="그중 불만" value={h?.todoNeg} href="/inbox?sentiment=neg" bad />
          </dl>
          <Button size="lg" block className="mt-4" onClick={() => router.push('/inbox')}>
            {h && h.todo === 0 ? '지난 답글 보기' : '답글 달러 가기'}
          </Button>
        </div>
        <div className="lt-hero-side">
          <h2 className="text-lg">오늘 할 일</h2>
          <p className="mt-1 text-label text-ink-2">더비서가 급한 것부터 정리해 뒀어요</p>
          <div className="mt-2 -mb-3 divide-y divide-line">
            {!h
              ? [0, 1, 2].map((i) => <Skeleton key={i} className="my-3 h-12" />)
              : h.tasks.map((t) => {
                  const I = TASK_ICON[t.kind];
                  return (
                    <Link key={t.id} href={t.href} className="flex min-h-16 items-center gap-3 py-3">
                      <IconTile tone={I.tone}>
                        <I.icon className="size-5" />
                      </IconTile>
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-semibold">{t.title}</span>
                        <span className="mt-0.5 block text-label text-ink-2">{t.detail}</span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-ink-2" />
                    </Link>
                  );
                })}
          </div>
        </div>
      </section>

      <div className="grid lg:grid-cols-3 lg:gap-5">
        <div className="flex min-w-0 flex-col lg:col-span-2 lg:gap-5">
          <section className={cn('lt-band grid grid-cols-2 gap-2 lg:gap-3', h?.salesYesterday ? 'lg:grid-cols-4' : 'lg:grid-cols-3')} aria-label="이번 주 숫자">
            {h?.salesYesterday && (
              <StatTile label="어제 매출" value={man(h.salesYesterday.value).replace(/만?원$/, '')} unit="만원" delta={h.salesYesterday.vsLastWeek} deltaUnit="%" deltaLabel="지난주보다" onClick={() => router.push('/sales')} />
            )}
            <StatTile label="별점" value={h?.rating.value?.toFixed(2) ?? '-'} delta={h?.rating.delta7d} deltaLabel="지난주보다" trend={h?.week.map((w) => w.rating)} />
            <StatTile label="새 리뷰 · 7일" value={num(h?.reviews7d)} unit="개" delta={h?.reviewsDelta} deltaLabel="지난주보다" trend={h?.week.map((w) => w.reviews)} />
            <StatTile className={h?.salesYesterday ? undefined : 'col-span-2 lg:col-span-1'} label="인스타 팔로워" value={num(h?.followers.value)} unit="명" delta={h?.followers.delta7d} deltaLabel="최근 7일" />
          </section>

          <InboxPreview />
        </div>

        {/* 오른쪽 */}
        <div className="flex min-w-0 flex-col lg:gap-5">
          <Card>
            <CardHeader title="이번 주 리뷰" sub="날짜별 새 리뷰 수" />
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
              <Skeleton className="h-40" />
            )}
          </Card>

          <Card>
            <CardHeader title="손님들이 말하는 우리 가게" sub="최근 리뷰를 모아 정리했어요" action={<MoreLink href="/insights">자세히</MoreLink>} />
            <div className="flex flex-col gap-6">
              <Highlight tone="ok" title="칭찬" items={h?.highlights.praise} />
              <Highlight tone="bad" title="아쉬운 점" items={h?.highlights.complaints} />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Highlight({ title, items, tone }: { title: string; items?: string[]; tone: 'ok' | 'bad' }) {
  return (
    <div>
      <Badge tone={tone} dot>
        {title}
      </Badge>
      {!items ? (
        <Skeleton className="mt-3 h-16" />
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {items.map((t) => (
            <li key={t} className="py-2 text-sm font-medium">
              {t}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** 핵심 덩어리 안 숫자 줄 */
function HeroRow({ label, value, href, bad }: { label: string; value?: number; href: string; bad?: boolean }) {
  return (
    <Link href={href} className="flex min-h-11 items-center justify-between gap-3">
      <dt className="text-ink-2">{label}</dt>
      <dd className={cn('text-base font-semibold tabular', bad && !!value && 'text-bad')}>{value == null ? '-' : `${value}개`}</dd>
    </Link>
  );
}
