'use client';

import { ago, SENTIMENT_LABEL, type Sentiment } from '@lite/shared';
import { Badge, BarChart, Card, CardHeader, LineChart, SENTIMENT_COLOR, Segmented, SegmentBar, Skeleton, StatTile, cn } from '@lite/ui';
import { useState } from 'react';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useQuery } from '@/lib/query';

const md = (iso: string) => {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

export default function InsightsPage() {
  const { storeId } = useApp();
  const [days, setDays] = useState<'7' | '30' | '90'>('30');
  const q = useQuery(storeId ? `analytics:${storeId}:${days}` : null, () => api.analytics(storeId!, Number(days)));
  const a = q.data;
  const total = a ? Object.values(a.sentiment).reduce((s, v) => s + v, 0) : 0;
  const ratingNow = a?.ratingTrend.at(-1)?.rating ?? null;
  const ratingFirst = a?.ratingTrend[0]?.rating ?? null;
  const reviews = a?.ratingTrend.reduce((s, r) => s + r.reviews, 0) ?? 0;
  const maxTopic = Math.max(1, ...(a?.topics.map((t) => t.pos + t.neg) ?? [1]));

  return (
    <div>
      <PageHeader title="분석" sub="리뷰에서 손님 목소리를 찾아요" action={<Segmented value={days} onChange={setDays} options={[{ value: '7', label: '7일' }, { value: '30', label: '30일' }, { value: '90', label: '90일' }]} />} />

      <section className="grid grid-cols-2 gap-2 pb-6 lg:grid-cols-4 lg:gap-3 lg:pb-5" aria-label="요약 숫자">
        <StatTile label="별점" value={ratingNow?.toFixed(2) ?? '-'} delta={ratingNow != null && ratingFirst != null ? +(ratingNow - ratingFirst).toFixed(2) : null} deltaLabel={`${days}일 전보다`} />
        <StatTile label="새 리뷰" value={reviews.toLocaleString('ko-KR')} unit="개" />
        <StatTile label="답글률" value={a ? Math.round(a.replyRate * 100) : '-'} unit="%" />
        <StatTile label="평균 답글 시간" value={a?.avgReplyHours?.toFixed(1) ?? '-'} unit="시간" />
      </section>

      <div className="grid lg:grid-cols-3 lg:gap-5">
        <Card className="lg:col-span-2">
          <CardHeader title="더비서가 정리한 이번 기간" sub={a?.summary.updatedAt ? `${ago(a.summary.updatedAt)} 정리` : '최근 리뷰 요약'} />
          <div className="grid gap-6 md:grid-cols-3">
            <Summary tone="ok" title="칭찬" items={a?.summary.praise} />
            <Summary tone="bad" title="불만" items={a?.summary.complaints} />
            <Summary tone="neutral" title="해 볼 일" items={a?.summary.todo} />
          </div>
        </Card>

        <Card>
          <CardHeader title="반응 비율" sub={`리뷰 ${total}개 기준`} />
          {a ? <SegmentBar height={12} parts={(['pos', 'mix', 'neg', 'neu'] as Sentiment[]).map((k) => ({ key: k, label: SENTIMENT_LABEL[k], value: a.sentiment[k], color: SENTIMENT_COLOR[k] }))} /> : <Skeleton className="h-12" />}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="별점 추이" sub="날짜별 평균 별점" />
          {a ? <LineChart height={232} data={a.ratingTrend.map((r) => ({ label: md(r.date), value: r.rating }))} format={(v) => v.toFixed(2) + '점'} /> : <Skeleton className="h-44" />}
        </Card>

        <Card>
          <CardHeader
            title="자주 나온 주제"
            sub={
              <span className="flex gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-[2px] bg-[var(--c-viz-pos)]" />
                  좋았다
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-[2px] bg-[var(--c-viz-neg)]" />
                  아쉬웠다
                </span>
              </span>
            }
          />
          <div className="flex flex-col gap-3">
            {!a ? (
              <Skeleton className="h-48" />
            ) : (
              a.topics.map((t) => (
                <div key={t.topic} className="grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-3">
                  <span className="text-sm font-medium">{t.topic}</span>
                  <div className="flex h-2 gap-0.5" title={`좋음 ${t.pos} · 아쉬움 ${t.neg}`}>
                    <div className="rounded-[2px] bg-[var(--c-viz-pos)]" style={{ width: `${(t.pos / maxTopic) * 100}%` }} />
                    <div className="rounded-[2px] bg-[var(--c-viz-neg)]" style={{ width: `${(t.neg / maxTopic) * 100}%` }} />
                  </div>
                  <span className="min-w-12 text-right text-label text-ink-2 tabular">
                    {t.pos} · <span className={cn(t.neg > t.pos && 'font-medium text-bad')}>{t.neg}</span>
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="날짜별 새 리뷰" sub="최근 14일" />
          {a ? <BarChart height={150} highlightLast data={a.ratingTrend.slice(-14).map((r) => ({ label: md(r.date), value: r.reviews }))} format={(v) => `${v}개`} /> : <Skeleton className="h-40" />}
        </Card>

        <Card>
          <CardHeader title="주간 리포트" sub="매주 월요일 아침에 와요" className="mb-1" />
          <div className="divide-y divide-line">
            {a?.reports.map((r) => (
              <div key={r.id} className="py-3">
                <p className="text-xs text-ink-2">{r.week}</p>
                <p className="mt-0.5 text-sm font-medium">{r.title}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader title="인스타그램 팔로워" sub={`최근 ${days}일`} />
          {a ? <LineChart height={150} data={a.followerTrend.map((r) => ({ label: md(r.date), value: r.ig }))} format={(v) => v.toLocaleString('ko-KR') + '명'} /> : <Skeleton className="h-36" />}
        </Card>
      </div>
    </div>
  );
}

function Summary({ tone, title, items }: { tone: 'ok' | 'bad' | 'neutral'; title: string; items?: string[] }) {
  return (
    <div className="min-w-0">
      <Badge tone={tone} dot>
        {title}
      </Badge>
      {!items ? (
        <Skeleton className="mt-3 h-20" />
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {items.map((t) => (
            <li key={t} className="text-sm">
              {t}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
