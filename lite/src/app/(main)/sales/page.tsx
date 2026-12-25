'use client';

import { ago, man, num } from '@lite/shared';
import { Button, Card, CardHeader, Coins, Empty, Segmented, Skeleton } from '@lite/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { MoreLink } from '@/components/more-link';
import { addMonth, byDate, dayName, DOW, dateOf, lastDay, monthName, pct, splitOf, ymdOf } from '@/components/sales/lib';
import { Calendar, ChannelBars, Delta, MenuRank, MonthStepper, Orders, Places, Rows, Settle, SidePair, Won } from '@/components/sales/parts';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useQuery } from '@/lib/query';

/** 매출: 연결한 포스(홀)와 배달앱의 주문 · 매출 · 정산 */
export default function SalesPage() {
  const { storeId } = useApp();
  const router = useRouter();
  // 오늘 날짜는 화면에 뜬 뒤에 정한다 (미리 만들어 둔 화면과 날짜가 어긋나지 않게)
  const [today, setToday] = useState('');
  const [ym, setYm] = useState('');
  const [day, setDay] = useState('');
  useEffect(() => {
    const t = ymdOf(new Date());
    setToday(t);
    setYm(t.slice(0, 7));
    setDay(t);
  }, []);

  const thisMonth = today.slice(0, 7);
  const isNow = ym === thisMonth;
  const upto = isNow ? Number(today.slice(8)) : 31;
  const prev = ym && addMonth(ym, -1);
  const range = (k: string, from: string, to: string) => [storeId && ym ? `sales:${storeId}:${k}:${from}:${to}` : null, () => api.sales(storeId!, from, to)] as const;
  const month = useQuery(...range('m', `${ym}-01`, ym && `${ym}-${lastDay(ym)}`), { refreshMs: 60_000 });
  // 지난달 같은 날까지와 견준다
  const before = useQuery(...range('p', `${prev}-01`, prev && `${prev}-${String(Math.min(upto, lastDay(prev))).padStart(2, '0')}`));
  const picked = useQuery(...range('d', day, day));
  const orders = useQuery(storeId && day ? `sales:${storeId}:orders:${day}` : null, () => api.salesOrders(storeId!, day), { refreshMs: 60_000 });
  const [scope, setScope] = useState<'day' | 'month'>('month');
  const m = month.data;

  function move(v: string) {
    setYm(v);
    setDay(v === thisMonth ? today : `${v}-${lastDay(v)}`);
  }

  const last = m?.sync.map((s) => s.lastAt).filter((x) => x !== null).sort().at(-1);
  const head = (
    <PageHeader title="매출" sub={m && !m.channels.length ? '포스나 배달앱을 연결하면 매출이 모여요' : last ? `${m!.sync.some((s) => s.channel === 'pos') ? '홀 포스 · ' : ''}배달앱 ${m!.sync.filter((s) => s.channel !== 'pos').length}곳 · ${ago(last)}에 새로 가져왔어요` : ' '} action={ym && (!m || m.channels.length > 0) ? <MonthStepper ym={ym} max={thisMonth} onChange={move} /> : undefined} />
  );

  if (m && !m.channels.length)
    return (
      <div>
        {head}
        <Empty
          icon={<Coins className="size-8" />}
          title="연결한 곳이 없어요"
          sub="포스를 연결하면 홀 매출이, 배달앱을 연결하면 지난 3년치 배달 매출부터 모여요."
          action={<Button onClick={() => router.push('/settings/connections')}>연결하기</Button>}
        />
      </div>
    );
  if (!m || !today)
    return (
      <div>
        {head}
        <Skeleton className="h-96 rounded-3xl" />
        <Skeleton className="mt-5 h-64 rounded-3xl" />
      </div>
    );

  // 홀(포스)과 배달앱을 둘 다 연결했을 때만 나눈다
  const both = m.channels.some((c) => c.channel === 'pos') && m.channels.some((c) => c.channel !== 'pos');
  const amounts = byDate(m.days);
  const done = [...amounts].filter(([d]) => d !== today);
  const avg = done.length ? done.reduce((s, [, v]) => s + v, 0) / done.length : 0;
  const top = [...done].sort((a, b) => b[1] - a[1])[0];
  const dow = [0, 1, 2, 3, 4, 5, 6]
    .map((w) => {
      const L = done.filter(([d]) => dateOf(d).getDay() === w);
      return { w, v: L.length ? L.reduce((s, [, v]) => s + v, 0) / L.length : 0 };
    })
    .sort((a, b) => b.v - a.v)[0];

  const summary = (
    <>
      <p className="text-label text-ink-2">{monthName(ym)} 매출</p>
      <div className="mt-1"><Won v={m.total.amount} /></div>
      <div className="mt-2"><Delta v={pct(m.total.amount, before.data?.total.amount ?? 0)} label={isNow ? `지난달 ${upto}일까지보다` : '지난달보다'} /></div>
      {both && <SidePair sides={splitOf(m)} className="mt-6" />}
      <Rows
        className="mt-5"
        items={[
          ['주문', `${num(m.total.orders)}건`],
          ['하루 평균', man(avg)],
          ...(top ? ([['가장 높은 날', man(top[1]), dayName(top[0])]] as [string, string, string][]) : []),
          ...(dow?.v ? ([['잘되는 요일', man(dow.v), `${DOW[dow.w]}요일 평균`]] as [string, string, string][]) : []),
        ]}
      />
    </>
  );
  const sums = scope === 'day' ? picked.data : m;
  const channels = (
    <Card className="lg:col-span-2">
      <CardHeader
        title={both ? '홀과 배달' : '배달앱별 매출'}
        sub={sums ? `${scope === 'day' ? dayName(day) : `${monthName(ym)} 전체`} ${man(sums.total.amount)}` : ' '}
        action={<Segmented value={scope} onChange={setScope} options={[{ value: 'day', label: day === today ? '오늘' : `${Number(day.slice(8))}일` }, { value: 'month', label: monthName(ym) }]} />}
      />
      {sums ? both ? <Places data={sums} /> : <ChannelBars items={sums.channels} /> : <Skeleton className="h-40" />}
    </Card>
  );
  const menus = (
    <Card>
      <CardHeader title="많이 팔린 메뉴" sub={`${monthName(ym)} 전체`} className="mb-1" />
      <MenuRank menus={m.menus} />
    </Card>
  );
  const pick = (d: string) => (setDay(d), setScope('day'));
  const calendar = <Calendar ym={ym} amounts={amounts} today={today} picked={day} onPick={pick} />;

  return (
    <div>
      {head}
      <section className="lt-hero">
        <div className="lt-hero-main">{summary}</div>
        <div className="lt-hero-side">{calendar}</div>
      </section>
      <div className="grid lg:mt-5 lg:grid-cols-3 lg:gap-5">
        {channels}
        {menus}
        <Card className="lg:col-span-2">
          <CardHeader title={day === today ? '방금 들어온 주문' : `${dayName(day)} 주문`} sub={day === today ? '새 주문은 10분마다 들어와요' : '늦은 주문부터'} className="mb-1" />
          <Orders list={orders.data?.orders} now={day === today} />
        </Card>
        <Card>
          <CardHeader title="입금되는 돈" sub={`배달앱 ${monthName(ym)} 주문 기준`} action={<MoreLink href="/settings/connections">연결 관리</MoreLink>} />
          <Settle data={m} />
        </Card>
      </div>
    </div>
  );
}
