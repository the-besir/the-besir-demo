/**
 * 매출 · 대시보드 · 브리핑 가짜 API.
 * 모든 금액은 base.ts storeDaySales / storeDayOrders 에서 나와서 일 · 월 · 연 · 순위 · 메뉴 합계가 서로 맞는다.
 * 오늘은 '실시간'(sales/live)으로만 보이고, 일매출 원본(sales/days · daily · monthly)은 어제까지다.
 */
import { get, post, type Ctx, type Route } from '../core';
import {
  BRAND_STORES,
  OPEN_STORES,
  addDays,
  addYm,
  daysBetween,
  lastDay,
  monthsBetween,
  pick,
  rand,
  rint,
  shortName,
  storeById,
  storeDayOrders,
  storeDaySales,
  ymd,
  ym,
  iso,
  ago,
  type DemoStore,
} from '../base';

// ───────── 화면 타입 (admin sales/sales-data.ts · _dash/data.ts · brief/build.ts 에서 옮김)

interface DayRec {
  storeId: string;
  date: string;
  total: number;
  hall: number | null;
  delivery: number | null;
  takeout: number | null;
  lunch: number | null;
  orders: number | null;
  guests: number | null;
  source: string;
  note: string | null;
  collectedAt: string;
}
interface HourRec {
  storeId: string;
  date: string;
  hour: number;
  amount: number;
  orders: number | null;
}
interface LiveRec {
  storeId: string;
  name: string;
  date: string;
  at: string;
  total: number;
  orders: number;
  guests: number | null;
  hall: number | null;
  delivery: number | null;
  takeout: number | null;
  lunch: number | null;
  openAmount: number | null;
  openOrders: number | null;
  tables: number | null;
  topMenus: [string, number, number][];
}
interface MenuResp {
  items: { id: string; name: string; group: string }[];
  rows: { storeId: string; month: string; menuId: string; channel: string; taste: string; qty: number; amount: number }[];
}
interface StoreHead {
  id: string;
  code: string;
  name: string;
  type: string;
  status: string;
}
interface MonthlyResp {
  year: number;
  years: number[];
  rows: (StoreHead & { months: (number | null)[]; total: number })[];
  totals: number[];
}
interface DailyResp {
  month: string;
  days: number;
  rows: (StoreHead & { days: (number | null)[]; total: number })[];
  totals: number[];
}
interface Dashboard {
  today: string;
  stores: { direct: number; franchise: number };
  latest: {
    date: string;
    total: number;
    lastWeekTotal: number;
    stores: { storeId: string; name: string; total: number; lastWeek: number | null; hall: number | null; delivery: number | null; takeout: number | null; lunch: number | null }[];
  } | null;
  monthToDate: number;
  ordersToday: number;
  pendingApprovals: number;
}
interface ReviewCount {
  n: number;
  pos: number;
  neu: number;
  neg: number;
}
interface Snap {
  value: number;
  d7: number | null;
  n: number;
}
interface StoreN {
  storeId: string;
  name: string;
  n: number;
}
interface Insights {
  today: string;
  reviews: {
    yesterday: number;
    yesterdayBy: StoreN[];
    d7: ReviewCount;
    d30: ReviewCount;
    month: ReviewCount;
    prevMonth: ReviewCount;
    todo30: number;
    neg7: StoreN[];
    recent: { id: string; store: string; author: string | null; rating: number | null; body: string; at: string; s: 'pos' | 'neu' | 'neg'; replied: boolean }[];
    lastSync: { status: 'DONE' | 'FAILED'; at: string | null; error: string | null } | null;
  };
  sns: { naverReviews: Snap | null; instagram: Snap | null; threads: Snap | null; threadsViews: Snap | null; kakao: Snap | null };
  menu: { month: string; items: { name: string; group: string; qty: number; amount: number; share: number | null }[] };
  live: {
    at: string;
    total: number;
    orders: number;
    guests: number | null;
    openAmount: number | null;
    openOrders: number | null;
    tables: number | null;
    stores: { name: string; total: number; orders: number; guests: number | null; openAmount: number | null; openOrders: number | null; tables: number | null }[];
    menus: { name: string; qty: number; amount: number }[];
  } | null;
  todo: { approvals: number; ownerRequests: number; newLeads: number; overdueActions: StoreN[] };
}
interface CustRow {
  storeId: string;
  ym: string;
  vc: number | null;
  comp: string[];
  purp: string[];
  res: 'yes' | 'no' | null;
  wait: 'now' | 'short' | 'long' | null;
}
interface CustData {
  from: string;
  months: number;
  stores: { id: string; name: string }[];
  missing: number;
  rows: CustRow[];
  tickets: { storeId: string; ym: string; total: number; orders: number }[];
  receipts: { storeId: string; ym: string; n: number; amount: number; b: number[]; c: Record<string, number> | null }[];
}
interface NewsData {
  news: { ok: boolean; reason?: string; items: { topic: string; title: string; link: string; summary: string; date: string }[] };
  festivals: { ok: boolean; reason?: string; items: { title: string; address: string; start: string; end: string; store: string; km: number; link: string }[] };
}
interface AiNote {
  title: string | null;
  body: string;
  by: string | null;
  createdAt: string;
}

// ───────── 공용 계산

/** 확정 일매출이 있는 마지막 날 (어제) */
const lastDate = () => ymd(-1);
const head = (s: DemoStore): StoreHead => ({ id: s.id, code: s.code, name: s.name, type: s.type, status: s.status });

/** 매장 · 날 매출 (오늘 · 미래는 0) */
const daySales = (s: DemoStore, d: string) => (d > lastDate() ? 0 : storeDaySales(s, d));

const monthCache = new Map<string, number>();
/** 매장 한 달 매출 (어제까지) */
const monthSales = (s: DemoStore, m: string) => {
  const k = `${s.id}|${m}|${lastDate()}`;
  let v = monthCache.get(k);
  if (v == null) {
    v = 0;
    for (let i = 1; i <= lastDay(m); i++) v += daySales(s, `${m}-${String(i).padStart(2, '0')}`);
    monthCache.set(k, v);
  }
  return v;
};
const monthOrders = (s: DemoStore, m: string) => {
  let v = 0;
  for (let i = 1; i <= lastDay(m); i++) {
    const d = `${m}-${String(i).padStart(2, '0')}`;
    if (daySales(s, d)) v += storeDayOrders(s, d);
  }
  return v;
};

/** 매출을 홀 · 점심 · 배달 · 포장으로 나눔 (합 = total) */
function channels(s: DemoStore, d: string, total: number) {
  const dl = 0.18 + rand(s.id + 'dlv') * 0.14 + (rand(s.id + d + 'c1') - 0.5) * 0.06;
  const tk = 0.07 + rand(s.id + 'tk') * 0.06 + (rand(s.id + d + 'c2') - 0.5) * 0.03;
  const lu = 0.1 + rand(s.id + 'lu') * 0.06;
  const delivery = Math.round((total * dl) / 100) * 100;
  const takeout = Math.round((total * tk) / 100) * 100;
  const lunch = Math.round((total * lu) / 100) * 100;
  return { hall: total - delivery - takeout - lunch, delivery, takeout, lunch };
}
const guestsOf = (s: DemoStore, d: string, orders: number) => Math.round(orders * (2.1 + rand(s.id + d + 'g') * 0.6));
const collectedAt = (d: string) => new Date(Date.parse(`${d}T23:40:00+09:00`) + rint(d + 'col', 0, 50) * 60_000).toISOString();

/** 오늘 지금까지 영업한 비율 (밤 · 새벽에도 숫자가 보이게 최소 0.3) */
const liveFrac = () => {
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', hour: 'numeric', hour12: false }).format(new Date())) % 24;
  const m = new Date().getUTCMinutes();
  return Math.min(1, Math.max(0.3, (h + m / 60 - 10.5) / 11.5));
};

// ───────── 메뉴

const MENU_ITEMS = [
  { id: 'm-01', name: '쭈꾸미삼겹', group: '메인(쭈꾸미)', price: 15_000, share: 0.22, taste: true },
  { id: 'm-02', name: '쭈꾸미우삼겹', group: '메인(쭈꾸미)', price: 16_000, share: 0.17, taste: true },
  { id: 'm-03', name: '쭈꾸미철판', group: '메인(쭈꾸미)', price: 14_000, share: 0.12, taste: true },
  { id: 'm-04', name: '쭈꾸미새우', group: '메인(쭈꾸미)', price: 16_000, share: 0.08, taste: true },
  { id: 'm-05', name: '쭈꾸미왕새우', group: '메인(쭈꾸미)', price: 18_000, share: 0.05, taste: true },
  { id: 'm-06', name: '쭈꾸미정식', group: '메인(쭈꾸미)', price: 12_000, share: 0.07, taste: true },
  { id: 'm-07', name: '깍두기볶음밥', group: '볶음밥', price: 3_000, share: 0.08, taste: false },
  { id: 'm-08', name: '계란찜', group: '사이드', price: 4_000, share: 0.03, taste: false },
  { id: 'm-09', name: '쭈꾸미낙지만두', group: '사이드', price: 7_000, share: 0.03, taste: false },
  { id: 'm-10', name: '왕새우튀김', group: '사이드', price: 6_000, share: 0.02, taste: false },
  { id: 'm-11', name: '치즈사리', group: '추가·사리', price: 3_000, share: 0.03, taste: false },
  { id: 'm-12', name: '우동사리', group: '추가·사리', price: 2_000, share: 0.02, taste: false },
  { id: 'm-13', name: '소주', group: '주류', price: 5_000, share: 0.03, taste: false },
  { id: 'm-14', name: '맥주', group: '주류', price: 5_000, share: 0.02, taste: false },
  { id: 'm-15', name: '음료', group: '음료', price: 2_000, share: 0.01, taste: false },
] as const;
const SHARE_SUM = MENU_ITEMS.reduce((a, m) => a + m.share, 0);
const CH_SPLIT: [string, number][] = [
  ['hall', 0.55],
  ['lunch', 0.12],
  ['delivery', 0.23],
  ['takeout', 0.1],
];
const TASTES: [string, number][] = [
  ['보통맛', 0.55],
  ['매운맛', 0.3],
  ['순한맛', 0.15],
];

/** 금액을 메뉴별로 나눈 [메뉴, 수량, 금액] */
function menuSplit(s: DemoStore, key: string, total: number) {
  const ws = MENU_ITEMS.map((m) => m.share * (0.85 + rand(s.id + key + m.id) * 0.3));
  const wt = ws.reduce((a, w) => a + w, 0);
  return MENU_ITEMS.map((m, i) => {
    const qty = Math.max(1, Math.round((total * ws[i]) / wt / m.price));
    return { m, qty, amount: qty * m.price };
  });
}

function menuRows(from: string, to: string): MenuResp {
  // POS 메뉴 판매는 최근 14달 (지난달 · 작년 같은 달 비교가 되게)
  const first = addYm(ym(), -13);
  const months = monthsBetween(from < first ? first : from, to > ym() ? ym() : to);
  const rows: MenuResp['rows'] = [];
  for (const s of OPEN_STORES)
    for (const mo of months) {
      const tot = monthSales(s, mo);
      if (!tot) continue;
      for (const { m, amount } of menuSplit(s, mo, tot)) {
        const cws = CH_SPLIT.map(([ch, cw]) => [ch, cw * (0.8 + rand(s.id + mo + m.id + ch) * 0.4)] as const);
        const ct = cws.reduce((a, [, w]) => a + w, 0);
        for (const [ch, cw] of cws) {
          // 맛은 메인 메뉴의 홀 · 배달만 나눠 적는다 (나머지는 보통맛)
          const tastes: [string, number][] = !m.taste ? [['', 1]] : ch === 'hall' || ch === 'delivery' ? TASTES : [['보통맛', 1]];
          for (const [t, tw] of tastes) {
            const a = Math.round((amount * (cw / ct) * tw) / m.price) * m.price;
            if (!a) continue;
            rows.push({ storeId: s.id, month: mo, menuId: m.id, channel: ch, taste: t, qty: a / m.price, amount: a });
          }
        }
      }
    }
  return { items: MENU_ITEMS.map((m) => ({ id: m.id, name: m.name, group: m.group })), rows };
}

// ───────── 매출 응답

function dayRecs(from: string, to: string): DayRec[] {
  const end = to > lastDate() ? lastDate() : to;
  const out: DayRec[] = [];
  for (const d of daysBetween(from, end))
    for (const s of OPEN_STORES) {
      const total = daySales(s, d);
      if (!total) continue;
      const orders = storeDayOrders(s, d);
      const manual = rand(s.id + d + 'man') < 0.03;
      const ch = channels(s, d, total);
      out.push({
        storeId: s.id,
        date: d,
        total,
        hall: manual ? null : ch.hall,
        delivery: manual ? null : ch.delivery,
        takeout: manual ? null : ch.takeout,
        lunch: manual ? null : ch.lunch,
        orders: manual ? null : orders,
        guests: manual ? null : guestsOf(s, d, orders),
        source: manual ? 'manual' : s.posVendor === 'KIWOOM' ? 'kiwoom' : 'okpos',
        note: manual ? pick(s.id + d + 'note', ['포스 점검으로 직접 입력', '단체 예약 현금 결제 포함', '정전으로 영수증 합산 입력', '점주 카톡 보고값']) : null,
        collectedAt: manual ? new Date(Date.parse(`${d}T22:10:00+09:00`)).toISOString() : collectedAt(d),
      });
    }
  return out;
}

/** 시간대 가중치 (11시 ~ 21시) */
const HOUR_W: Record<number, number> = { 11: 0.07, 12: 0.14, 13: 0.1, 14: 0.04, 15: 0.02, 16: 0.03, 17: 0.1, 18: 0.15, 19: 0.16, 20: 0.11, 21: 0.08 };
function hourRecs(from: string, to: string): HourRec[] {
  const start = from < '2026-09-01' ? '2026-09-01' : from;
  const end = to > lastDate() ? lastDate() : to;
  const out: HourRec[] = [];
  for (const d of daysBetween(start, end))
    for (const s of OPEN_STORES) {
      const total = daySales(s, d);
      if (!total) continue;
      const orders = storeDayOrders(s, d);
      const ws = Object.entries(HOUR_W).map(([h, w]) => [Number(h), w * (0.75 + rand(s.id + d + h) * 0.5)] as const);
      const wt = ws.reduce((a, [, w]) => a + w, 0);
      for (const [h, w] of ws)
        out.push({ storeId: s.id, date: d, hour: h, amount: Math.round((total * w) / wt / 100) * 100, orders: Math.max(1, Math.round((orders * w) / wt)) });
    }
  return out;
}

function liveRecs(): LiveRec[] {
  const td = ymd();
  const f = liveFrac();
  return OPEN_STORES.map((s, i) => {
    const total = Math.round((storeDaySales(s, td) * f * (0.92 + rand(s.id + td + 'lf') * 0.16)) / 100) * 100;
    const orders = Math.max(1, Math.round(storeDayOrders(s, td) * f));
    const ch = channels(s, td, total);
    const noOpen = s.posVendor === 'OKPOS' && i % 3 === 0;
    const top = menuSplit(s, td, total)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6)
      .map((x) => [x.m.name, x.qty, x.amount] as [string, number, number]);
    return {
      storeId: s.id,
      name: s.name,
      date: td,
      at: ago(rint(s.id + td + 'at', 1, 9)),
      total,
      orders,
      guests: guestsOf(s, td, orders),
      ...ch,
      openAmount: noOpen ? null : rint(s.id + td + 'oa', 4, 22) * 10_000,
      openOrders: noOpen ? null : rint(s.id + td + 'oo', 2, 9),
      tables: noOpen ? null : rint(s.id + td + 'tb', 3, 12),
      topMenus: top,
    };
  }).sort((a, b) => b.total - a.total);
}

const YEAR0 = 2019;
function monthly(year: number): MonthlyResp {
  const curY = Number(ymd().slice(0, 4));
  const rows = BRAND_STORES.map((s) => {
    const months = Array.from({ length: 12 }, (_, i) => {
      const v = monthSales(s, `${year}-${String(i + 1).padStart(2, '0')}`);
      return v || null;
    });
    return { ...head(s), months, total: months.reduce<number>((a, v) => a + (v ?? 0), 0) };
  }).filter((r) => r.total > 0);
  const totals = Array.from({ length: 12 }, (_, i) => rows.reduce((a, r) => a + (r.months[i] ?? 0), 0));
  return { year, years: Array.from({ length: curY - YEAR0 + 1 }, (_, i) => YEAR0 + i), rows, totals };
}

function daily(month: string): DailyResp {
  const n = lastDay(month);
  const rows = BRAND_STORES.map((s) => {
    const days = Array.from({ length: n }, (_, i) => daySales(s, `${month}-${String(i + 1).padStart(2, '0')}`) || null);
    return { ...head(s), days, total: days.reduce<number>((a, v) => a + (v ?? 0), 0) };
  }).filter((r) => r.total > 0);
  const totals = Array.from({ length: n }, (_, i) => rows.reduce((a, r) => a + (r.days[i] ?? 0), 0));
  return { month, days: n, rows, totals };
}

// ───────── 대시보드

function dashboard(): Dashboard {
  const d = lastDate();
  const pw = addDays(d, -7);
  const stores = OPEN_STORES.map((s) => {
    const total = daySales(s, d);
    return { storeId: s.id, name: s.name, total, lastWeek: daySales(s, pw) || null, ...channels(s, d, total) };
  })
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total);
  let mtd = 0;
  for (const s of OPEN_STORES) mtd += monthSales(s, ym());
  return {
    today: ymd(),
    stores: { direct: OPEN_STORES.filter((s) => s.type === 'DIRECT').length, franchise: OPEN_STORES.filter((s) => s.type === 'FRANCHISE').length },
    latest: {
      date: d,
      total: stores.reduce((a, x) => a + x.total, 0),
      lastWeekTotal: OPEN_STORES.reduce((a, s) => a + daySales(s, pw), 0),
      stores,
    },
    monthToDate: mtd,
    ordersToday: 7,
    pendingApprovals: 3,
  };
}

const REVIEWS: { s: 'pos' | 'neu' | 'neg'; rating: number | null; body: string; author: string | null }[] = [
  { s: 'pos', rating: 5, body: '쭈꾸미삼겹 양념이 딱 적당히 매워서 계속 들어가요. 마지막 깍두기볶음밥은 무조건 드세요!', author: '쭈꾸미러버' },
  { s: 'pos', rating: 5, body: '직원분들이 철판을 직접 볶아 주셔서 편했어요. 아이랑 순한맛으로 먹었는데 잘 먹네요.', author: '두아이맘' },
  { s: 'neg', rating: 2, body: '주말 저녁이라 그런지 40분 넘게 기다렸어요. 대기 안내가 조금 더 정확했으면 좋겠습니다.', author: '배고픈곰' },
  { s: 'neu', rating: 4, body: '맛은 괜찮았는데 우삼겹 양이 지난번보다 살짝 적은 느낌이었어요.', author: '동네주민' },
  { s: 'pos', rating: null, body: '', author: 'mint_day' },
  { s: 'pos', rating: 5, body: '회식으로 왔는데 단체석이 넓어서 좋았어요. 치즈사리 추가 강추합니다.', author: '김대리' },
  { s: 'neg', rating: null, body: '배달 받았는데 볶음밥이 다 식어서 왔어요. 포장 상태 확인 부탁드려요.', author: '야식킹' },
  { s: 'neu', rating: 3, body: '평범하게 맛있어요. 주차가 조금 불편했습니다.', author: null },
  { s: 'pos', rating: 5, body: '왕새우가 정말 커요! 매운맛 도전했는데 쿨피스 없으면 힘들 뻔 ㅎㅎ', author: '매운거장인' },
  { s: 'pos', rating: 4, body: '점심 정식 가성비 최고. 혼밥하기에도 부담 없어요.', author: '혼밥러' },
];

function insights(): Insights {
  const td = ymd();
  const live = liveRecs();
  const sum = <T,>(a: T[], f: (x: T) => number | null) => a.reduce((x, y) => x + (f(y) ?? 0), 0);
  const menusToday = new Map<string, { qty: number; amount: number }>();
  for (const s of live)
    for (const [n, q, a] of s.topMenus) {
      const o = menusToday.get(n) ?? { qty: 0, amount: 0 };
      o.qty += q;
      o.amount += a;
      menusToday.set(n, o);
    }
  // 이번 달 메뉴 TOP 5 (sales/menu 와 같은 계산)
  const mo = ym();
  const mm = menuRows(mo, mo);
  const byM = new Map<string, { qty: number; amount: number }>();
  for (const r of mm.rows) {
    const o = byM.get(r.menuId) ?? { qty: 0, amount: 0 };
    o.qty += r.qty;
    o.amount += r.amount;
    byM.set(r.menuId, o);
  }
  const mTot = [...byM.values()].reduce((a, x) => a + x.amount, 0) || 1;
  const items = MENU_ITEMS.filter((m) => m.group === '메인(쭈꾸미)' || m.group === '볶음밥' || m.group === '사이드')
    .map((m) => ({ name: m.name, group: m.group, qty: byM.get(m.id)?.qty ?? 0, amount: byM.get(m.id)?.amount ?? 0, share: (byM.get(m.id)?.amount ?? 0) / mTot }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);
  const st = (i: number, n: number): StoreN => ({ storeId: OPEN_STORES[i].id, name: OPEN_STORES[i].name, n });
  return {
    today: td,
    reviews: {
      yesterday: 23,
      yesterdayBy: [st(0, 5), st(3, 4), st(10, 3), st(2, 3), st(14, 2), st(4, 2), st(6, 2), st(1, 2)],
      d7: { n: 148, pos: 121, neu: 19, neg: 8 },
      d30: { n: 612, pos: 498, neu: 79, neg: 35 },
      month: { n: 371, pos: 305, neu: 46, neg: 20 },
      prevMonth: { n: 588, pos: 471, neu: 82, neg: 35 },
      todo30: 14,
      neg7: [st(11, 3), st(6, 2)],
      recent: REVIEWS.map((r, i) => ({
        id: `rv-${i + 1}`,
        store: OPEN_STORES[(i * 4 + 1) % OPEN_STORES.length].name,
        author: r.author,
        rating: r.rating,
        body: r.body,
        at: ymd(-Math.floor(i / 3)),
        s: r.s,
        replied: i % 3 !== 2,
      })),
      lastSync: { status: 'DONE', at: iso(0, 6, 12), error: null },
    },
    sns: {
      naverReviews: { value: 18_426, d7: 148, n: OPEN_STORES.length },
      instagram: { value: 24_830, d7: 182, n: 9 },
      threads: { value: 3_124, d7: 47, n: 1 },
      threadsViews: { value: 48_210, d7: 6_350, n: 1 },
      kakao: { value: 9_872, d7: 64, n: 12 },
    },
    menu: { month: mo, items },
    live: {
      at: live.map((s) => s.at).sort().pop()!,
      total: sum(live, (s) => s.total),
      orders: sum(live, (s) => s.orders),
      guests: sum(live, (s) => s.guests),
      openAmount: sum(live, (s) => s.openAmount),
      openOrders: sum(live, (s) => s.openOrders),
      tables: sum(live, (s) => s.tables),
      stores: live.map((s) => ({ name: s.name, total: s.total, orders: s.orders, guests: s.guests, openAmount: s.openAmount, openOrders: s.openOrders, tables: s.tables })),
      menus: [...menusToday].map(([name, x]) => ({ name, ...x })).sort((a, b) => b.qty - a.qty).slice(0, 8),
    },
    todo: { approvals: 3, ownerRequests: 2, newLeads: 4, overdueActions: [st(11, 2), st(7, 1)] },
  };
}

// ───────── 고객 분석

const COMP = ['연인', '친구', '동료', '가족', '혼자'];
const PURP = ['일상', '데이트', '친목', '가족모임', '회식', '기념일', '나들이', '여행'];
function customers(nIn: number): CustData {
  const n = Math.min(Math.max(Math.round(nIn) || 12, 1), 36);
  const yms = Array.from({ length: n }, (_, i) => ym(i - n + 1));
  const rows: CustRow[] = [];
  const tickets: CustData['tickets'] = [];
  const receipts: CustData['receipts'] = [];
  for (const s of OPEN_STORES)
    for (const m of yms) {
      const total = monthSales(s, m);
      if (!total) continue;
      const orders = monthOrders(s, m);
      tickets.push({ storeId: s.id, ym: m, total, orders });
      const b = [0.22, 0.46, 0.24, 0.08].map((w, i) => Math.round(orders * w * (0.85 + rand(s.id + m + 'b' + i) * 0.3)));
      receipts.push({
        storeId: s.id,
        ym: m,
        n: orders,
        amount: total,
        b,
        c:
          s.posVendor === 'KIWOOM'
            ? { 신용: Math.round(orders * 0.52), 체크: Math.round(orders * 0.27), 법인: Math.round(orders * 0.06), 간편: Math.round(orders * 0.11), 미확인: Math.round(orders * 0.04) }
            : null,
      });
      const cnt = rint(s.id + m + 'rv', 10, 24) * (m === ym() ? 0.6 : 1);
      for (let i = 0; i < cnt; i++) {
        const k = `${s.id}${m}${i}`;
        const r = rand(k + 'vc');
        const vc = r < 0.06 ? null : r < 0.6 ? 1 : r < 0.8 ? 2 : r < 0.9 ? 3 : r < 0.95 ? 4 : rint(k + 'v5', 5, 9);
        const comp = [pick(k + 'cp', COMP)];
        if (rand(k + 'cp2') < 0.15) comp.push(pick(k + 'cp3', COMP.filter((c) => c !== comp[0])));
        const purp = [pick(k + 'pp', PURP)];
        if (rand(k + 'pp2') < 0.25) purp.push(pick(k + 'pp3', PURP.filter((p) => p !== purp[0])));
        const rr = rand(k + 'res');
        const wr = rand(k + 'wt');
        rows.push({
          storeId: s.id,
          ym: m,
          vc,
          comp: rand(k + 'nc') < 0.1 ? [] : comp,
          purp: rand(k + 'np') < 0.1 ? [] : purp,
          res: rr < 0.18 ? 'yes' : rr < 0.85 ? 'no' : null,
          wait: wr < 0.55 ? 'now' : wr < 0.78 ? 'short' : wr < 0.92 ? 'long' : null,
        });
      }
    }
  return {
    from: yms[0],
    months: n,
    stores: BRAND_STORES.filter((s) => s.status !== 'CLOSED').map((s) => ({ id: s.id, name: s.name })),
    missing: rows.filter((r) => r.vc == null).length,
    rows,
    tickets,
    receipts,
  };
}

// ───────── 뉴스 · AI 요약

function news(): NewsData {
  const N = (topic: string, title: string, summary: string, off: number, i: number) => ({
    topic,
    title,
    link: `https://news.example.com/article/${1000 + i}`,
    summary,
    date: ymd(-off),
  });
  return {
    news: {
      ok: true,
      items: [
        N('쭈꾸미 소식', '서해안 쭈꾸미 어획량 회복세… 봄 시세 안정 전망', '올해 서해안 쭈꾸미 어획량이 전년보다 12% 늘며 산지 가격이 안정될 것으로 보인다.', 0, 1),
        N('쭈꾸미 소식', '보령 쭈꾸미·도다리 축제 내년 3월 개최 확정', '보령시는 대천항 일대에서 쭈꾸미·도다리 축제를 열기로 하고 참가 업체를 모집한다.', 1, 2),
        N('쭈꾸미 소식', '냉동 쭈꾸미 수입 단가 소폭 상승… 외식업계 원가 부담', '베트남·태국산 냉동 쭈꾸미 수입 단가가 전월 대비 3% 올랐다.', 2, 3),
        N('쭈꾸미 소식', '"매운맛 단계 고른다"… 쭈꾸미 전문점 맞춤 메뉴 인기', '맵기 단계를 고르는 쭈꾸미 전문점이 2030 세대 사이에서 인기를 끌고 있다.', 4, 4),
        N('외식 트렌드', '연말 단체 회식 수요 회복… 철판·구이 업종 예약 30% 늘어', '연말을 맞아 단체 회식 예약이 늘면서 철판·구이 업종이 수혜를 보고 있다.', 0, 5),
        N('외식 트렌드', '외식 프랜차이즈, 배달 수수료 부담에 포장 할인 확대', '주요 외식 프랜차이즈가 포장 주문 할인을 늘리며 배달 의존도 낮추기에 나섰다.', 1, 6),
        N('외식 트렌드', '키오스크·테이블오더 도입 매장 1년 새 두 배', '중소 외식 매장의 테이블오더 도입이 빠르게 늘며 인건비 절감 효과가 나타나고 있다.', 3, 7),
        N('외식 트렌드', '내년 최저임금 인상 앞두고 가맹점 인력 운영 고민', '가맹점주들이 내년 인건비 상승에 대비해 영업시간 조정과 인력 재배치를 검토 중이다.', 5, 8),
      ],
    },
    festivals: {
      ok: true,
      items: [
        { title: '안성맞춤 겨울 빛축제', address: '경기도 안성시 보개면 안성맞춤랜드', start: ymd(-3), end: ymd(25), store: '안성깍두기 안성본점', km: 4.2, link: 'https://festival.example.com/1' },
        { title: '동탄 호수공원 크리스마스 마켓', address: '경기도 화성시 동탄호수공원', start: ymd(2), end: ymd(9), store: '안성깍두기 동탄호수점', km: 0.6, link: 'https://festival.example.com/2' },
        { title: '수원 화성행궁 겨울 야행', address: '경기도 수원시 팔달구 정조로 825', start: ymd(5), end: ymd(12), store: '안성깍두기 수원인계점', km: 2.8, link: 'https://festival.example.com/3' },
      ],
    },
  };
}

const man = (won: number) => {
  const v = Math.round(won / 10_000);
  const e = Math.floor(v / 10_000);
  const r = v % 10_000;
  return `${e ? `${e}억 ` : ''}${r ? `${r.toLocaleString('ko-KR')}만 ` : ''}원`;
};
function aiNote(kind: string, date: string, made = false): AiNote {
  const y = lastDate();
  const yd = OPEN_STORES.reduce((a, s) => a + daySales(s, y), 0);
  const lw = OPEN_STORES.reduce((a, s) => a + daySales(s, addDays(y, -7)), 0);
  const top = [...OPEN_STORES].sort((a, b) => daySales(b, y) - daySales(a, y));
  const pct = lw ? Math.round((yd / lw - 1) * 1000) / 10 : 0;
  const mo = kind === 'brief.month' ? date.slice(0, 7) : ym();
  const mt = OPEN_STORES.reduce((a, s) => a + monthSales(s, mo), 0);
  const body =
    kind === 'brief.month'
      ? [
          `[핵심] ${Number(mo.slice(5))}월 브랜드 매출 ${man(mt)}, ${shortName(top[0])} · ${shortName(top[1])}이 전체의 ${Math.round(((monthSales(top[0], mo) + monthSales(top[1], mo)) / (mt || 1)) * 100)}%를 차지했어요.`,
          `[핵심] 주말(금 · 토) 매출 비중이 41%로 지난달보다 2%p 올랐어요.`,
          `[주의] ${shortName(storeById('st-12'))} 매출이 3개월 연속 줄고 있어요. 점검 상태도 함께 확인이 필요해요.`,
          `[할 일] 판교역점 · 송도센트럴점 오픈 준비 일정과 초도 물량을 이번 주 안에 확정해 주세요.`,
        ]
      : [
          `[핵심] 어제 브랜드 매출 ${man(yd)}, 지난주 같은 요일보다 ${pct >= 0 ? '+' : ''}${pct}%예요. 1위는 ${shortName(top[0])}(${man(daySales(top[0], y))}).`,
          `[핵심] 어제 새 리뷰 23건 중 부정 리뷰는 2건이에요.`,
          `[주의] ${shortName(storeById('st-12'))} 부정 리뷰가 최근 7일 3건이에요. 대기 안내 관련 불만이 겹쳐요.`,
          `[할 일] 답글 안 단 리뷰 14건, 승인 대기 3건을 오늘 안에 처리해 주세요.`,
        ];
  return {
    title: kind === 'brief.month' ? `${Number(mo.slice(5))}월 브리핑 AI 요약` : '오늘 브리핑 AI 요약',
    body: body.join('\n'),
    by: made ? 'Claude' : 'Claude (자동)',
    createdAt: made ? new Date().toISOString() : kind === 'brief.month' ? iso(-1, 9, 5) : iso(0, 7, 30),
  };
}

// ───────── 경로

const q = (c: Ctx, k: string, d: string) => c.query.get(k) || d;

export const routes: Route[] = [
  get('dashboard', () => dashboard()),
  get('dashboard/insights', () => insights()),

  get('sales/monthly', (c: Ctx) => monthly(Number(q(c, 'year', ymd().slice(0, 4))))),
  get('sales/daily', (c: Ctx) => daily(q(c, 'month', ym()))),
  post('sales/daily', () => ({ ok: true })),
  get('sales/days', (c: Ctx) => dayRecs(q(c, 'from', `${ym()}-01`), q(c, 'to', ymd()))),
  get('sales/hourly', (c: Ctx) => hourRecs(q(c, 'from', `${ym()}-01`), q(c, 'to', ymd()))),
  get('sales/menu', (c: Ctx) => menuRows(q(c, 'from', addYm(ym(), -13)), q(c, 'to', ym()))),
  get('sales/live', () => liveRecs()),
  get('sales/customers', (c: Ctx) => customers(Number(q(c, 'months', '12')))),
  post('sales/customers/refresh', () => ({ queued: OPEN_STORES.length, status: 'QUEUED' })),

  get('news', () => news()),
  get('ai/notes/latest', (c: Ctx) => aiNote(q(c, 'kind', 'brief.day'), q(c, 'date', ymd()))),
  post('ai/notes/brief', (c: Ctx) => aiNote(String(c.body?.kind ?? 'brief.day'), String(c.body?.date ?? ymd()), true)),

  // AI 목소리: 빈 값을 주면 화면이 기기 목소리로 읽는다 (무음 wav 를 주면 아무 소리도 안 나서 이쪽이 자연스럽다)
  post('tts', () => ({ whole: '' })),
];
