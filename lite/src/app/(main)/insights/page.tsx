'use client';

import { ago, SENTIMENT_LABEL, type Sentiment } from '@lite/shared';
import { BarChart, Card, CardHeader, LineChart, SENTIMENT_COLOR, Segmented, SegmentBar, Skeleton, StatTile, cn } from '@lite/ui';
import { CalendarRange, ChevronRight, Clock, Lightbulb, MessageSquareReply, Star, ThumbsDown, ThumbsUp } from 'lucide-react';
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
      <PageHeader title="분석" sub="리뷰에서 손님 목소리를 찾아요" action={<Segmented size="sm" value={days} onChange={setDays} options={[{ value: '7', label: '7일' }, { value: '30', label: '30일' }, { value: '90', label: '90일' }]} />} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatTile label="별점" icon={<Star className="size-3.5" />} value={ratingNow?.toFixed(2) ?? '-'} delta={ratingNow != null && ratingFirst != null ? +(ratingNow - ratingFirst).toFixed(2) : null} deltaLabel={`${days}일 전보다`} />
        <StatTile label="새 리뷰" icon={<MessageSquareReply className="size-3.5" />} value={reviews.toLocaleString('ko-KR')} unit="개" />
        <StatTile label="답글률" icon={<ThumbsUp className="size-3.5" />} value={a ? Math.round(a.replyRate * 100) : '-'} unit="%" />
        <StatTile label="평균 답글 시간" icon={<Clock className="size-3.5" />} value={a?.avgReplyHours?.toFixed(1) ?? '-'} unit="시간" />
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-3 lg:gap-6">
        <Card className="lg:col-span-2">
          <CardHeader title="AI 가 정리한 이번 기간" sub={a?.summary.updatedAt ? `${ago(a.summary.updatedAt)} 업데이트` : '최근 리뷰 요약'} />
          <div className="grid gap-5 p-5 md:grid-cols-3">
            <Summary icon={<ThumbsUp className="size-4" />} cls="text-ok" title="칭찬" items={a?.summary.praise} />
            <Summary icon={<ThumbsDown className="size-4" />} cls="text-bad" title="불만" items={a?.summary.complaints} />
            <Summary icon={<Lightbulb className="size-4" />} cls="text-brand" title="해 볼 일" items={a?.summary.todo} />
          </div>
        </Card>

        <Card>
          <CardHeader title="감정 비율" sub={`리뷰 ${total}개 기준`} />
          <div className="p-5">
            {a ? (
              <SegmentBar
                height={12}
                parts={(['pos', 'mix', 'neg', 'neu'] as Sentiment[]).map((k) => ({ key: k, label: SENTIMENT_LABEL[k], value: a.sentiment[k], color: SENTIMENT_COLOR[k] }))}
              />
            ) : (
              <Skeleton className="h-12" />
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="별점 추이" sub="날짜별 평균 별점" />
          <div className="px-5 pt-4 pb-5">{a ? <LineChart height={180} data={a.ratingTrend.map((r) => ({ label: md(r.date), value: r.rating }))} format={(v) => v.toFixed(2) + '점'} /> : <Skeleton className="h-44" />}</div>
        </Card>

        <Card>
          <CardHeader title="자주 나온 주제" sub="좋았다 · 아쉬웠다" />
          <div className="flex flex-col gap-3 p-5">
            {!a ? (
              <Skeleton className="h-48" />
            ) : (
              a.topics.map((t) => (
                <div key={t.topic} className="grid grid-cols-[48px_1fr_auto] items-center gap-3">
                  <span className="text-[13px] font-semibold">{t.topic}</span>
                  <div className="flex h-2.5 gap-[2px]" title={`좋음 ${t.pos} · 아쉬움 ${t.neg}`}>
                    <div className="rounded-l-[4px] bg-[var(--c-viz-pos)]" style={{ width: `${(t.pos / maxTopic) * 100}%` }} />
                    <div className="rounded-r-[4px] bg-[var(--c-viz-neg)]" style={{ width: `${(t.neg / maxTopic) * 100}%` }} />
                  </div>
                  <span className="text-xs text-ink-3 tabular">
                    {t.pos}·<span className={cn(t.neg > t.pos && 'font-bold text-bad')}>{t.neg}</span>
                  </span>
                </div>
              ))
            )}
            {a && (
              <div className="mt-1 flex gap-4 text-xs text-ink-2">
                <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-[var(--c-viz-pos)]" />좋았다</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-[var(--c-viz-neg)]" />아쉬웠다</span>
              </div>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="날짜별 새 리뷰" />
          <div className="px-5 pt-4 pb-5">
            {a ? <BarChart height={150} highlightLast data={a.ratingTrend.slice(-14).map((r) => ({ label: md(r.date), value: r.reviews }))} format={(v) => `${v}개`} /> : <Skeleton className="h-40" />}
          </div>
        </Card>

        <Card>
          <CardHeader title="주간 리포트" sub="매주 월요일 아침에 와요" />
          <div className="mt-2 pb-2">
            {a?.reports.map((r) => (
              <div key={r.id} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/60">
                <span className="flex size-9 items-center justify-center rounded-xl bg-muted text-ink-2">
                  <CalendarRange className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-ink-3">{r.week}</span>
                  <span className="block truncate text-[14px] font-semibold">{r.title}</span>
                </span>
                <ChevronRight className="size-4 text-ink-3" />
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader title="인스타그램 팔로워" />
          <div className="px-5 pt-4 pb-5">{a ? <LineChart height={150} data={a.followerTrend.map((r) => ({ label: md(r.date), value: r.ig }))} format={(v) => v.toLocaleString('ko-KR') + '명'} /> : <Skeleton className="h-36" />}</div>
        </Card>
      </div>
    </div>
  );
}

function Summary({ icon, cls, title, items }: { icon: React.ReactNode; cls: string; title: string; items?: string[] }) {
  return (
    <div>
      <p className={cn('mb-2 flex items-center gap-1.5 text-[13px] font-bold', cls)}>
        {icon}
        {title}
      </p>
      {!items ? (
        <Skeleton className="h-20" />
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((t) => (
            <li key={t} className="text-[13px] leading-relaxed text-ink-2">
              {t}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
