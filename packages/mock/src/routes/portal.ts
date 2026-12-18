/**
 * 점주 포털(portal/) 가짜 API: 발주 · 현황 · 정산 · 공지 · 요청 · 로그인 계정 요청 · 전자서명.
 * 로그인 점주는 ME_OWNER_STORE(평택고덕점). 발주 품목은 PRODUCTS, 정산 매출은 storeDaySales 로 맞춘다.
 * 발주 · 취소 · 공지 확인 · 서명 · 요청은 이 서버 프로세스 메모리에 잠깐 남겨 화면 흐름이 이어지게 한다.
 */
import { get, post, type Ctx, type Route } from '../core';
import {
  BRAND_STORES,
  ME_OWNER_STORE,
  PRODUCTS,
  addDays,
  addYm,
  ago,
  daysBetween,
  iso,
  lastDay,
  pick,
  rand,
  rint,
  storeDaySales,
  ym,
  ymd,
} from '../base';

const ME = ME_OWNER_STORE;

// ── 화면 타입 (portal/src 에서 그대로) ─────────────────────
interface Cutoff {
  today: string;
  open: boolean;
  cutoffHour: number;
  closeAt: string;
  deliveryDate: string;
}
interface Product {
  id: string;
  name: string;
  unit: string;
  group: string | null;
  price: number;
  note: string | null;
  my: number;
  n: number;
}
type OStatus = 'SUBMITTED' | 'CONFIRMED' | 'SHIPPED' | 'DELIVERED' | 'REJECTED' | 'CANCELED';
interface Order {
  id: string;
  no: string;
  orderDate: string;
  deliveryDate: string | null;
  status: OStatus;
  total: number;
  hqNote: string | null;
  createdAt: string;
  items: { name: string; qty: number }[];
}
interface Home {
  store: { id: string; name: string };
  cutoff: Cutoff;
  notice: string;
  products: Product[];
  orders: Order[];
}
interface Row {
  id: string;
  no: string | null;
  d: string;
  ship: string | null;
  src: 'jette' | 'app';
  st: string;
  ret: boolean;
  tot: number;
  it: [string, number, number][];
}
interface History {
  today: string;
  orders: Row[];
}
type BStatus = 'ISSUED' | 'PAID' | 'PARTIAL' | 'OVERDUE' | 'DRAFT' | 'CANCELED';
interface Bill {
  id: string;
  no: string;
  kind: 'ROYALTY' | 'SUPPLY' | 'OPEN' | 'ETC';
  kindName: string;
  period: string;
  amount: number;
  paid: number;
  left: number;
  issuedAt: string | null;
  dueAt: string | null;
  status: BStatus;
  items: { name: string; amount: number }[];
  payments: { amount: number; paidAt: string }[];
}
interface Month {
  period: string;
  sales: number | null;
  royaltyEstimate: number | null;
  jetteSupply: number;
  appSupply: number;
  bills: Bill[];
}
interface Settle {
  bank: string | null;
  royaltyType: 'RATE' | 'FIXED' | 'NONE';
  royaltyValue: number | null;
  royaltyDueDay: number;
  receivable: number;
  months: Month[];
  bills: Bill[];
}
interface OwnerNotice {
  id: string;
  type: 'GENERAL' | 'NEGOTIATION' | 'CONSENT';
  title: string;
  body: string;
  startsAt: string | null;
  endsAt: string | null;
  status: 'active' | 'closed';
  consentKind: 'ACCOUNT' | 'AD' | 'PROMO' | 'ETC' | null;
  result: string | null;
  createdAt: string;
  unread: boolean;
  ack: {
    readAt: string | null;
    opinion: string | null;
    opinionAt: string | null;
    agreedAt: string | null;
    disagreedAt: string | null;
    disagreeReason: string | null;
    signerName: string | null;
    signature: string | null;
  } | null;
}
interface OwnerRequest {
  id: string;
  kind: string;
  body: string;
  status: 'open' | 'doing' | 'done';
  answer: string | null;
  answeredAt: string | null;
  createdAt: string;
}
interface NoticeData {
  unread: number;
  notices: OwnerNotice[];
  requests: OwnerRequest[];
}
interface NotificationItem {
  id: string;
  kind: string;
  title: string;
  body?: string | null;
  link?: string | null;
  readAt?: string | null;
  createdAt: string;
}
interface Peek {
  title: string;
  statusName: string;
  role: string;
  name: string;
  needsAuth: boolean;
  signed: boolean;
}
interface Doc {
  title: string;
  status: 'DRAFT' | 'SENT' | 'SIGNED' | 'EXPIRED' | 'CANCELED';
  statusName: string;
  body: string;
  fields: Record<string, string>;
  inputs: Record<string, Record<string, string>>;
  signatures: Record<string, string>;
  me: { role: string; name: string; signed: boolean; fields: string[]; spots: number };
  signers: { role: string; name: string; signedAt: string | null }[];
  docHash: string | null;
  hash: string | null;
  signedAt: string | null;
}

// ── 도우미 ──────────────────────────────────────────────
const P = (id: string) => PRODUCTS.find((p) => p.id === id)!;
const compact = (d: string) => d.replace(/-/g, '').slice(2);
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
/** 다음 배송일 (일요일은 쉬고 월요일) */
const nextShip = (d: string) => (dow(addDays(d, 1)) === 0 ? addDays(d, 2) : addDays(d, 1));
/** 지금 한국 시각 (시) */
const kstHour = () => new Date(Date.now() + 9 * 3_600_000).getUTCHours() + new Date(Date.now() + 9 * 3_600_000).getUTCMinutes() / 60;

/** 손글씨 서명처럼 보이는 그림 (data URL) */
const signatureImg = (seed: string) => {
  const y = (k: string, a: number, b: number) => rint(seed + k, a, b);
  const d = `M14 ${y('a', 70, 86)} C 40 ${y('b', 10, 30)}, 62 ${y('c', 96, 110)}, 84 ${y('d', 50, 64)} S 120 ${y('e', 20, 34)}, 138 ${y('f', 70, 84)} S 176 ${y('g', 96, 106)}, 196 ${y('h', 46, 58)} C 214 ${y('i', 24, 36)}, 236 ${y('j', 80, 96)}, 262 ${y('k', 60, 72)} S 300 ${y('l', 30, 44)}, 326 ${y('m', 66, 78)}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="120" viewBox="0 0 360 120"><path d="${d}" fill="none" stroke="#1d2433" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 ${y('u', 92, 100)} L 300 ${y('v', 86, 94)}" stroke="#1d2433" stroke-width="2" stroke-linecap="round" opacity=".55"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};
const hex = (seed: string, n = 64) => Array.from({ length: n }, (_, i) => '0123456789abcdef'[rint(seed + i, 0, 15)]).join('');

// ── 발주 (앱) ───────────────────────────────────────────
const CUTOFF_HOUR = 15;
const today = () => ymd();

/** 앱 발주 기본 목록 (최근 2주). 상태를 고루 */
const baseAppOrders = (): Order[] => {
  const mk = (
    n: number,
    off: number,
    hh: number,
    mm: number,
    status: OStatus,
    items: [string, number][],
    hqNote: string | null,
  ): Order => {
    const d = ymd(off);
    return {
      id: `po-${String(n).padStart(3, '0')}`,
      no: `A${compact(d)}-${String(rint(`po${n}`, 10, 99)).padStart(3, '0')}`,
      orderDate: d,
      deliveryDate: status === 'REJECTED' || status === 'CANCELED' ? null : nextShip(d),
      status,
      total: items.reduce((a, [id, q]) => a + P(id).price * q, 0),
      hqNote,
      createdAt: iso(off, hh, mm),
      items: items.map(([id, q]) => ({ name: P(id).name, qty: q })),
    };
  };
  return [
    mk(1, 0, 10, 12, 'SUBMITTED', [['p-01', 6], ['p-07', 2], ['p-10', 1]], null),
    mk(2, 0, 8, 41, 'CONFIRMED', [['p-03', 3], ['p-04', 2], ['p-06', 1]], '내일 오전 9시 전 도착 예정이에요.'),
    mk(3, -1, 13, 27, 'SHIPPED', [['p-01', 8], ['p-02', 2], ['p-09', 2], ['p-12', 1]], '한결물류 냉동차로 출고했어요 (기사 010-0000-1234).'),
    mk(4, -2, 11, 5, 'DELIVERED', [['p-05', 3], ['p-11', 2], ['p-08', 2]], null),
    mk(5, -4, 14, 18, 'REJECTED', [['p-05', 6], ['p-10', 2]], '새우 재고가 부족해 반려했어요. 금요일 입고 뒤 다시 넣어 주세요.'),
    mk(6, -5, 9, 52, 'DELIVERED', [['p-01', 10], ['p-03', 4], ['p-07', 2], ['p-06', 1]], '소스는 새 용기(5kg 통)로 바뀌어 나가요.'),
    mk(7, -7, 12, 30, 'CANCELED', [['p-12', 2], ['p-09', 1]], '점주 요청으로 취소했어요.'),
    mk(8, -9, 10, 44, 'DELIVERED', [['p-10', 3], ['p-02', 2], ['p-04', 3]], '치즈는 2.5kg 대신 1kg × 3봉으로 보냈어요.'),
    mk(9, -12, 14, 2, 'DELIVERED', [['p-01', 7], ['p-08', 3], ['p-11', 3], ['p-07', 3]], null),
  ];
};

/** 메모리 상태: 새로 넣은 발주 · 취소한 발주 */
const addedOrders: Order[] = [];
const canceled = new Set<string>();
let orderSeq = 100;

const appOrders = (): Order[] =>
  [...addedOrders, ...baseAppOrders()].map((o) =>
    canceled.has(o.id) ? { ...o, status: 'CANCELED' as const, deliveryDate: null, hqNote: o.hqNote ?? '점주가 앱에서 취소했어요.' } : o,
  );

const cutoff = (): Cutoff => {
  const td = today();
  const h = kstHour();
  // 데모는 언제 열어도 '발주 가능' 화면이 보이게: 오후 3시가 지났으면 마감을 지금부터 2시간 47분 뒤로 둔다
  const closeAt = h < CUTOFF_HOUR ? iso(0, CUTOFF_HOUR, 0) : ago(-167);
  return { today: td, open: true, cutoffHour: CUTOFF_HOUR, closeAt, deliveryDate: nextShip(td) };
};

const PRODUCT_NOTE: Record<string, string> = {
  'p-01': '필수 · 냉동',
  'p-02': '필수 · 생물, 화 · 금 입고',
  'p-03': '필수 · 냉장',
  'p-04': '필수 · 냉장',
  'p-05': '금요일 입고',
  'p-06': '필수 · 본사 레시피',
  'p-07': '필수 · 안성 공장 직송',
  'p-10': '1kg × 3봉으로 바뀔 수 있음',
  'p-12': '로고 인쇄 용기',
};

const products = (): Product[] =>
  PRODUCTS.map((p, i) => ({
    id: p.id,
    name: p.name,
    unit: p.unit,
    group: i === 11 ? null : p.category,
    price: p.price,
    note: PRODUCT_NOTE[p.id] ?? null,
    my: ['p-01', 'p-07', 'p-03', 'p-10'].includes(p.id) ? rint(p.id + 'my', 3, 9) : rint(p.id + 'my', 0, 1),
    n: rint(p.id + 'n', 12, 140),
  }));

const ORDER_NOTICE =
  '[12월 발주 안내]\n· 12/24(목) · 12/31(목)은 오후 1시에 마감해요.\n· 1/1(금)은 배송이 없어요. 12/31 발주는 1/2(토)에 도착해요.\n· 쭈꾸미 원팩은 연말 수요가 많아 1회 30팩까지만 받아요.';

// ── 발주 기록 (제때 + 앱, 2년) ─────────────────────────
const JETTE_BASE: [string, number, boolean][] = [
  ['p-01', 38, true],
  ['p-02', 10, true],
  ['p-03', 16, true],
  ['p-04', 13, true],
  ['p-05', 6, false],
  ['p-06', 5, true],
  ['p-07', 8, true],
  ['p-08', 5, false],
  ['p-09', 6, false],
  ['p-10', 5, false],
  ['p-11', 6, false],
  ['p-12', 2, false],
];

const historyRows = (): Row[] => {
  const td = today();
  const rows: Row[] = [];
  for (const d of daysBetween(ymd(-760), td)) {
    const w = dow(d);
    if (w === 1 || w === 3 || w === 5) {
      const prev = storeDaySales(ME, addDays(d, -1)) || ME.avgDaily;
      const f = (prev / ME.avgDaily) * 0.9;
      const it: [string, number, number][] = [];
      for (const [id, q, req] of JETTE_BASE) {
        if (!req && rand(d + id) < 0.45) continue;
        const qty = Math.max(1, Math.round(q * f * (0.8 + rand(d + id + 'q') * 0.4)));
        it.push([P(id).name, qty, qty * P(id).price]);
      }
      const age = Math.round((Date.parse(td) - Date.parse(d)) / 86_400_000);
      rows.push({
        id: `jt-${d}`,
        no: `JT${compact(d)}-${rint(d + 'no', 100, 999)}`,
        d,
        ship: nextShip(d),
        src: 'jette',
        st: age === 0 ? '접수' : age === 1 ? '출고' : age === 2 ? '배송중' : '배송완료',
        ret: false,
        tot: it.reduce((a, x) => a + x[2], 0),
        it,
      });
      // 가끔 반품 (같은 날 제때 기록에 따로 한 줄)
      if (age > 3 && rand(d + 'ret') < 0.05) {
        const p = P(pick(d + 'rp', ['p-02', 'p-05', 'p-09', 'p-10'] as const));
        const q = rint(d + 'rq', 1, 2);
        rows.push({ id: `jr-${d}`, no: `JR${compact(d)}-${rint(d + 'rn', 100, 999)}`, d, ship: d, src: 'jette', st: '반품', ret: true, tot: -q * p.price, it: [[p.name, q, -q * p.price]] });
      }
    }
    // 오래된 앱 발주 (급할 때 소량)
    if (d < ymd(-13) && d >= '2025-06-01' && rand(d + 'app') < 0.09) {
      const ids = ['p-01', 'p-07', 'p-10', 'p-05', 'p-12'];
      const it: [string, number, number][] = ids
        .filter((id) => rand(d + id + 'a') < 0.6)
        .map((id) => {
          const q = rint(d + id + 'aq', 1, 6);
          return [P(id).name, q, q * P(id).price];
        });
      if (it.length)
        rows.push({ id: `ap-${d}`, no: `A${compact(d)}-0${rint(d + 'an', 10, 99)}`, d, ship: nextShip(d), src: 'app', st: '배송완료', ret: false, tot: it.reduce((a, x) => a + x[2], 0), it });
    }
  }
  const APP_ST: Record<OStatus, string> = { SUBMITTED: '접수', CONFIRMED: '확정', SHIPPED: '출고', DELIVERED: '배송완료', REJECTED: '반려', CANCELED: '취소' };
  for (const o of appOrders()) {
    if (o.status === 'REJECTED' || o.status === 'CANCELED') continue;
    const it: [string, number, number][] = o.items.map((x) => {
      const p = PRODUCTS.find((pp) => pp.name === x.name)!;
      return [x.name, x.qty, x.qty * p.price];
    });
    rows.push({ id: o.id, no: o.no, d: o.orderDate, ship: o.deliveryDate, src: 'app', st: APP_ST[o.status], ret: false, tot: o.total, it });
  }
  return rows.sort((a, b) => (a.d === b.d ? a.id.localeCompare(b.id) : b.d.localeCompare(a.d)));
};

// ── 정산 (월별) ─────────────────────────────────────────
const ROYALTY_DUE_DAY = 25;
const BANK = '농협 351-0000-1234-56 (주)푸름에프엔비';

const monthSales = (m: string) => {
  const end = m === ym() ? today() : `${m}-${String(lastDay(m)).padStart(2, '0')}`;
  return daysBetween(`${m}-01`, end).reduce((a, d) => a + storeDaySales(ME, d), 0);
};
const royaltyFor = (sales: number) =>
  ME.royaltyType === 'FIXED' ? ME.royaltyValue : ME.royaltyType === 'RATE' ? Math.round((sales * ME.royaltyValue) / 100 / 10) * 10 : 0;

const settle = (): Settle => {
  const rows = historyRows();
  const bills: Bill[] = [];
  const months: Month[] = [];
  let seq = 0;
  const bill = (
    period: string,
    kind: Bill['kind'],
    kindName: string,
    status: BStatus,
    items: { name: string; amount: number }[],
  ): Bill => {
    const next = addYm(period, 1);
    const amount = items.reduce((a, x) => a + x.amount, 0);
    const issuedAt = kind === 'ROYALTY' ? `${next}-05` : `${period}-${String(Math.min(20, lastDay(period))).padStart(2, '0')}`;
    const dueAt = kind === 'ROYALTY' ? `${next}-${ROYALTY_DUE_DAY}` : addDays(issuedAt, 14);
    const paid = status === 'PAID' ? amount : status === 'PARTIAL' ? Math.round(amount * 0.4 / 1000) * 1000 : 0;
    const left = status === 'DRAFT' || status === 'CANCELED' || status === 'PAID' ? 0 : amount - paid;
    const payDay = addDays(dueAt, -rint(period + kind, 0, 6));
    const payments =
      status === 'PAID'
        ? kind === 'ROYALTY' || amount < 500_000
          ? [{ amount, paidAt: payDay }]
          : [{ amount: Math.round(amount / 2), paidAt: addDays(payDay, -7) }, { amount: amount - Math.round(amount / 2), paidAt: payDay }]
        : status === 'PARTIAL'
          ? [{ amount: paid, paidAt: addDays(issuedAt, 3) }]
          : [];
    seq++;
    return {
      id: `bl-${period}-${seq}`,
      no: `B${period.replace('-', '').slice(2)}-${String(seq).padStart(3, '0')}`,
      kind,
      kindName,
      period,
      amount,
      paid,
      left,
      issuedAt,
      dueAt,
      status,
      items,
      payments,
    };
  };

  for (let i = 0; i < 12; i++) {
    const m = ym(-i);
    const sales = monthSales(m);
    const est = royaltyFor(sales);
    const inM = rows.filter((r) => r.d.slice(0, 7) === m);
    const appSum = inM.filter((r) => r.src === 'app').reduce((a, r) => a + r.tot, 0);
    const mb: Bill[] = [];
    const roy = (st: BStatus) =>
      mb.push(bill(m, 'ROYALTY', '로열티', st, [{ name: `${Number(m.slice(5))}월 로열티 (정액)`, amount: est }, { name: '부가세', amount: Math.round(est / 10) }]));
    if (i === 0) {
      roy('DRAFT');
      mb.push(bill(m, 'ETC', '판촉물 (연말 달력)', 'ISSUED', [{ name: '탁상 달력 200부', amount: 360_000 }, { name: '부가세', amount: 36_000 }]));
    } else if (i === 1) {
      roy('ISSUED');
      mb.push(bill(m, 'SUPPLY', '앱 발주 물품대', 'PARTIAL', [{ name: `${Number(m.slice(5))}월 앱 발주 물품`, amount: appSum || 1_284_000 }, { name: '배송비', amount: 30_000 }]));
    } else if (i === 2) {
      roy('PAID');
      mb.push(bill(m, 'ETC', 'POS 유지보수', 'OVERDUE', [{ name: '키오스크 터치패널 교체', amount: 270_000 }, { name: '부가세', amount: 27_000 }]));
    } else if (i === 3) {
      roy('PAID');
      mb.push(bill(m, 'ETC', '교육비', 'CANCELED', [{ name: '신메뉴 교육 (본사 부담으로 변경)', amount: 150_000 }]));
    } else if (i === 7) {
      roy('PAID');
      mb.push(bill(m, 'OPEN', '매장 리뉴얼 분담금', 'PAID', [{ name: '간판 교체', amount: 1_850_000 }, { name: '테이블 철판 12개', amount: 960_000 }, { name: '부가세', amount: 281_000 }]));
    } else {
      roy('PAID');
      if (i % 3 === 1 && appSum > 0) mb.push(bill(m, 'SUPPLY', '앱 발주 물품대', 'PAID', [{ name: `${Number(m.slice(5))}월 앱 발주 물품`, amount: appSum }]));
    }
    months.push({
      period: m,
      sales,
      royaltyEstimate: est,
      jetteSupply: inM.filter((r) => r.src === 'jette').reduce((a, r) => a + r.tot, 0),
      appSupply: inM.filter((r) => r.src === 'app').reduce((a, r) => a + r.tot, 0),
      bills: mb,
    });
    bills.push(...mb);
  }
  return {
    bank: BANK,
    royaltyType: ME.royaltyType,
    royaltyValue: ME.royaltyValue,
    royaltyDueDay: ROYALTY_DUE_DAY,
    receivable: bills.reduce((a, b) => a + b.left, 0),
    months,
    bills,
  };
};

// ── 공지 · 요청 ─────────────────────────────────────────
type Ack = NonNullable<OwnerNotice['ack']>;
const ack0 = (x: Partial<Ack>): Ack => ({
  readAt: null,
  opinion: null,
  opinionAt: null,
  agreedAt: null,
  disagreedAt: null,
  disagreeReason: null,
  signerName: null,
  signature: null,
  ...x,
});

const baseNotices = (): OwnerNotice[] => [
  {
    id: 'nt-01',
    type: 'CONSENT',
    title: '매장 네이버 · 인스타그램 계정 본사 사용 동의',
    body:
      '본사가 매장 리뷰 답글과 소식 글을 대신 올릴 수 있도록, 매장 네이버 스마트플레이스 · 인스타그램 계정을 본사가 사용하는 데 동의를 받습니다.\n\n1. 사용 범위: 리뷰 답글, 소식 · 이벤트 글 올리기, 통계 조회\n2. 사용 기간: 동의한 날부터 철회할 때까지\n3. 비밀번호는 본사 시스템에 암호화해 보관하며, 담당자 외에는 볼 수 없습니다.\n4. 언제든 요청 탭에서 "동의 철회"로 철회할 수 있습니다.',
    startsAt: ymd(-3),
    endsAt: ymd(9),
    status: 'active',
    consentKind: 'ACCOUNT',
    result: null,
    createdAt: iso(-3, 10, 20),
    unread: true,
    ack: null,
  },
  {
    id: 'nt-02',
    type: 'NEGOTIATION',
    title: '필수품목 변경 협의: 쭈꾸미 양념 소스 5kg 단가 조정',
    body:
      '원재료(고춧가루 · 물엿) 값이 올라 1월 1일부터 쭈꾸미 양념 소스 5kg 공급가를 42,000원 → 44,500원으로 올리려 합니다.\n\n· 인상 폭: 2,500원 (약 6%)\n· 매장 한 달 평균 사용량 기준 부담: 약 3만 원\n· 대신 1월 한 달은 소스 4통 이상 발주 시 1통당 1,000원 할인\n\n의견이 있으시면 마감일까지 남겨 주세요.',
    startsAt: ymd(-2),
    endsAt: ymd(5),
    status: 'active',
    consentKind: null,
    result: null,
    createdAt: iso(-2, 15, 40),
    unread: true,
    ack: null,
  },
  {
    id: 'nt-03',
    type: 'GENERAL',
    title: '연말 · 설 연휴 배송 일정 안내',
    body:
      '연말연시 물류 배송 일정을 알려 드립니다.\n\n· 12/24(목), 12/31(목): 오후 1시 발주 마감\n· 1/1(금): 배송 없음\n· 설 연휴 2/16(월) ~ 2/18(수): 배송 없음, 2/13(금) 발주분을 넉넉히 넣어 주세요.\n\n궁금한 점은 물류 담당(정우진)에게 연락 주세요.',
    startsAt: ymd(-1),
    endsAt: ymd(60),
    status: 'active',
    consentKind: null,
    result: null,
    createdAt: iso(-1, 9, 5),
    unread: true,
    ack: null,
  },
  {
    id: 'nt-04',
    type: 'CONSENT',
    title: '1월 신메뉴 「쭈꾸미왕새우 철판」 판촉 행사 참여 동의',
    body:
      '1월 한 달 동안 전 매장에서 신메뉴 출시 기념 판촉을 진행합니다.\n\n· 내용: 쭈꾸미왕새우 철판 주문 시 깍두기볶음밥 무료\n· 비용 분담: 본사 50% · 매장 50% (볶음밥 원가 기준)\n· 판촉물(포스터 · 테이블 POP)은 본사가 보내 드립니다.\n\n참여하시려면 아래에 서명해 주세요.',
    startsAt: ymd(-6),
    endsAt: ymd(4),
    status: 'active',
    consentKind: 'PROMO',
    result: null,
    createdAt: iso(-6, 11, 0),
    unread: false,
    ack: ack0({ readAt: iso(-5, 20, 14), agreedAt: iso(-5, 20, 18), signerName: ME.ownerName, signature: signatureImg('owner-promo') }),
  },
  {
    id: 'nt-05',
    type: 'CONSENT',
    title: '배달앱 공동 광고(배민 울트라콜) 분담 동의',
    body:
      '평택 · 오산권 매장이 함께 배민 울트라콜 광고를 3개월 진행하려 합니다.\n\n· 기간: 1월 ~ 3월\n· 매장 분담: 월 88,000원 (부가세 포함), 정산 청구서로 청구\n· 광고 지역: 고덕 · 세교 · 서정동\n\n동의하지 않으셔도 불이익은 없습니다.',
    startsAt: ymd(-8),
    endsAt: ymd(2),
    status: 'active',
    consentKind: 'AD',
    result: null,
    createdAt: iso(-8, 14, 30),
    unread: false,
    ack: ack0({ readAt: iso(-7, 9, 40), disagreedAt: iso(-7, 9, 46), disagreeReason: '고덕 쪽은 이미 매장에서 따로 광고 중이라 이번엔 빠지겠습니다.' }),
  },
  {
    id: 'nt-06',
    type: 'NEGOTIATION',
    title: '필수품목 추가 협의: 볶음밥용 깍두기 다짐 3kg',
    body:
      '매장마다 볶음밥 맛 차이가 커서, 볶음밥용 깍두기 다짐 3kg 을 필수품목으로 바꾸려 합니다.\n\n· 공급가: 14,500원 (변동 없음)\n· 매장 직접 다짐 대비 인건비 · 시간 절약\n\n의견 부탁드립니다.',
    startsAt: ymd(-10),
    endsAt: ymd(1),
    status: 'active',
    consentKind: null,
    result: null,
    createdAt: iso(-10, 16, 10),
    unread: false,
    ack: ack0({ readAt: iso(-9, 10, 2), opinion: '찬성합니다. 다만 주말 전에는 2팩 이상 들어올 수 있게 재고를 넉넉히 잡아 주세요.', opinionAt: iso(-9, 10, 8) }),
  },
  {
    id: 'nt-07',
    type: 'NEGOTIATION',
    title: '필수품목 변경 협의: 삼겹 슬라이스 두께 변경 (3mm → 4mm)',
    body: '고객 의견을 반영해 삼겹 슬라이스 두께를 3mm 에서 4mm 로 바꾸는 안을 협의합니다. 단가는 같습니다.',
    startsAt: ymd(-35),
    endsAt: ymd(-25),
    status: 'closed',
    consentKind: null,
    result:
      '20개 매장 중 16곳 찬성, 2곳 반대, 2곳 의견 없음.\n12월 1일 발주분부터 4mm 로 바꿨습니다. 굽는 시간은 30초 정도 늘려 주세요. 의견 주셔서 감사합니다.',
    createdAt: iso(-35, 13, 0),
    unread: false,
    ack: ack0({ readAt: iso(-34, 21, 30), opinion: '4mm 찬성입니다. 철판 온도 가이드도 같이 주시면 좋겠어요.', opinionAt: iso(-34, 21, 35) }),
  },
  {
    id: 'nt-08',
    type: 'CONSENT',
    title: '점주 포털 · 알림톡 개인정보 수집 이용 동의',
    body:
      '점주 포털과 카카오 알림톡 안내를 위해 아래 개인정보를 수집 · 이용합니다.\n\n· 항목: 이름, 휴대폰 번호, 생년월일\n· 목적: 로그인, 발주 · 정산 알림, 전자계약 본인 확인\n· 보관 기간: 가맹계약 종료 후 1년',
    startsAt: ymd(-60),
    endsAt: ymd(-30),
    status: 'closed',
    consentKind: 'ETC',
    result: null,
    createdAt: iso(-60, 10, 0),
    unread: false,
    ack: ack0({ readAt: iso(-59, 19, 2), agreedAt: iso(-59, 19, 5), signerName: ME.ownerName, signature: signatureImg('owner-privacy') }),
  },
  {
    id: 'nt-09',
    type: 'GENERAL',
    title: '위생 점검 결과 안내 (11월)',
    body:
      '11월 슈퍼바이저 위생 점검 결과입니다.\n\n· 평택고덕점: 92점 (우수)\n· 칭찬: 냉장고 온도 기록, 철판 세척 상태\n· 보완: 주방 바닥 배수구 청소 주 2회로 늘려 주세요.\n\n다음 점검은 1월 둘째 주입니다.',
    startsAt: ymd(-18),
    endsAt: ymd(12),
    status: 'active',
    consentKind: null,
    result: null,
    createdAt: iso(-18, 17, 20),
    unread: false,
    ack: ack0({ readAt: iso(-18, 21, 4) }),
  },
  {
    id: 'nt-10',
    type: 'GENERAL',
    title: '카드 단말기 교체 일정 안내',
    body: '12월 중 키움 카드 단말기를 새 모델로 바꿉니다. 설치 기사님이 방문 전날 연락드려요. 교체에는 20분쯤 걸리고, 비용은 본사가 부담합니다.',
    startsAt: ymd(-26),
    endsAt: ymd(-2),
    status: 'closed',
    consentKind: null,
    result: null,
    createdAt: iso(-26, 9, 30),
    unread: false,
    ack: ack0({ readAt: iso(-26, 13, 47) }),
  },
];

/** 메모리 상태: 공지별 응답 · 보낸 요청 */
const ackOverride = new Map<string, Ack>();
const addedRequests: OwnerRequest[] = [];

const notices = (): OwnerNotice[] =>
  baseNotices().map((n) => {
    const a = ackOverride.get(n.id);
    return a ? { ...n, ack: a, unread: false } : n;
  });

const baseRequests = (): OwnerRequest[] => [
  { id: 'rq-01', kind: '장비 · 시설', body: '3번 테이블 철판 코팅이 벗겨졌어요. 교체 가능할까요?', status: 'open', answer: null, answeredAt: null, createdAt: iso(0, 9, 12) },
  { id: 'rq-02', kind: '물류 · 발주', body: '내일 들어올 쭈꾸미 원팩 6팩을 10팩으로 늘릴 수 있을까요? 주말 단체 예약이 잡혔어요.', status: 'doing', answer: '물류팀에서 재고 확인 중이에요. 오후 2시 전에 다시 알려 드릴게요.', answeredAt: iso(-1, 11, 30), createdAt: iso(-1, 10, 48) },
  { id: 'rq-03', kind: '정산 · 로열티', body: '11월 앱 발주 물품대 청구서 금액이 발주 내역과 3만 원 차이가 나요. 확인 부탁드립니다.', status: 'doing', answer: '배송비 3만 원이 함께 청구된 것이에요. 다음 달부터는 청구서에 배송비를 따로 적어 드릴게요.', answeredAt: iso(-3, 16, 2), createdAt: iso(-4, 20, 15) },
  { id: 'rq-04', kind: '마케팅 · 홍보', body: '연말 단체 손님용 현수막 시안을 받을 수 있을까요? 매장 앞 1.5m 짜리요.', status: 'done', answer: '시안 2종을 카톡으로 보내 드렸어요. 고르시면 인쇄해서 금요일에 물류 편으로 보낼게요.', answeredAt: iso(-6, 14, 20), createdAt: iso(-7, 9, 33) },
  { id: 'rq-05', kind: '메뉴 · 레시피', body: '쭈꾸미왕새우 신메뉴 레시피 영상 링크가 안 열려요.', status: 'done', answer: '링크를 새로 올렸어요. 공지 탭 판촉 안내 맨 아래에서 다시 열어 보세요.', answeredAt: iso(-9, 10, 5), createdAt: iso(-9, 8, 50) },
  { id: 'rq-06', kind: '동의 철회', body: '배달앱 공동 광고 동의 건은 이번 분기만 빠지고 싶습니다.', status: 'done', answer: '확인했어요. 1 ~ 3월 공동 광고 대상에서 평택고덕점은 뺐습니다.', answeredAt: iso(-12, 15, 0), createdAt: iso(-13, 22, 10) },
  { id: 'rq-07', kind: '장비 · 시설', body: '후드 모터에서 소리가 커졌어요. 점검 와 주실 수 있나요?', status: 'done', answer: '목요일 오전 10시에 설비 기사님이 방문해 베어링을 바꿨어요. 비용은 본사 부담입니다.', answeredAt: iso(-17, 18, 40), createdAt: iso(-19, 21, 5) },
  { id: 'rq-08', kind: '기타', body: '알바생 위생교육 수료증은 어디서 받나요?', status: 'open', answer: null, answeredAt: null, createdAt: iso(-2, 23, 41) },
  { id: 'rq-09', kind: '물류 · 발주', body: '포장 용기 뚜껑이 잘 안 닫히는 게 섞여 왔어요 (20개 정도).', status: 'done', answer: '불량분 20개는 다음 배송 때 새 것으로 보내 드렸어요. 불편 드려 죄송합니다.', answeredAt: iso(-24, 13, 12), createdAt: iso(-25, 19, 30) },
];

const requests = () => [...addedRequests, ...baseRequests()];

const noticeData = (): NoticeData => {
  const ns = notices();
  return { unread: ns.filter((n) => n.unread).length, notices: ns, requests: requests() };
};

// ── 알림 (종) ───────────────────────────────────────────
const readNoteIds = new Set<string>();
const notes = (): NotificationItem[] =>
  [
    { id: 'pn-01', kind: 'order', title: '발주 A 확정', body: '오늘 08:41 넣은 발주가 확정됐어요. 내일 오전 도착 예정이에요.', link: '/order', readAt: null, createdAt: ago(35) },
    { id: 'pn-02', kind: 'request', title: '요청에 답변이 왔어요', body: '물류 · 발주: 쭈꾸미 원팩 수량 변경 건', link: '/request', readAt: null, createdAt: ago(60 * 5) },
    { id: 'pn-03', kind: 'notice', title: '새 공지: 연말 · 설 연휴 배송 일정 안내', body: '배송 없는 날을 확인해 주세요.', link: '/notice', readAt: null, createdAt: ago(60 * 26) },
    { id: 'pn-04', kind: 'consent', title: '동의 요청: 매장 계정 본사 사용', body: `마감 ${ymd(9).slice(5).replace('-', '/')} · 서명이 필요해요.`, link: '/notice', readAt: ago(60 * 50), createdAt: ago(60 * 72) },
    { id: 'pn-05', kind: 'order', title: '발주 반려', body: '새우 재고 부족으로 반려됐어요. 금요일 이후 다시 넣어 주세요.', link: '/order', readAt: ago(60 * 90), createdAt: ago(60 * 96) },
    { id: 'pn-06', kind: 'settle', title: '청구서 기한이 지났어요', body: 'POS 유지보수 297,000원 · 입금 확인이 안 됐어요.', link: '/settle', readAt: ago(60 * 140), createdAt: ago(60 * 150) },
    { id: 'pn-07', kind: 'notice', title: '협의 결과: 삼겹 슬라이스 두께 변경', body: '12월 1일 발주분부터 4mm 로 바뀌었어요.', link: '/notice', readAt: ago(60 * 24 * 20), createdAt: ago(60 * 24 * 21) },
  ].map((n) => (readNoteIds.has(n.id) || readNoteIds.has('*') ? { ...n, readAt: n.readAt ?? ago(1) } : n));

// ── 전자서명 ────────────────────────────────────────────
const CONTRACT_BODY = `【가맹계약 갱신 합의서】

주식회사 푸름에프엔비(이하 "갑")와 {{가맹점 상호}}의 점주(이하 "을")는 기존 가맹계약의 갱신에 관하여 다음과 같이 합의한다.

제1조 (계약 기간) 갱신 계약 기간은 {{계약 시작일}}부터 {{계약 종료일}}까지로 한다.
제2조 (가맹점 소재지) 가맹점 소재지는 {{가맹점 주소}}로 한다.
제3조 (로열티) 을은 매월 로열티 {{월 로열티}}(부가세 별도)를 다음 달 25일까지 갑이 정한 계좌로 입금한다.
제4조 (필수품목) 을은 갑이 정한 필수품목을 갑 또는 갑이 지정한 물류사를 통해 공급받는다. 필수품목의 추가 · 변경은 협의를 거친다.
제5조 (교육) 갑은 신메뉴 출시 시 을과 을의 직원에게 레시피 교육을 무상으로 제공한다.
제6조 (기타) 이 합의서에 없는 사항은 기존 가맹계약서와 가맹사업법을 따른다.

을의 자택 주소: {{을:자택 주소}}
을의 비상 연락처: {{을:비상 연락처}}

{{작성일}}

갑: 주식회사 푸름에프엔비 대표이사 {{갑 대표자}}   [[서명:갑]]
을: {{가맹점 상호}} 점주 {{을 성명}}   [[서명:을]]

【별첨 · 개인정보 수집 이용 동의】
을은 계약 이행을 위해 이름 · 연락처 · 주소를 수집 · 이용하는 데 동의한다.
동의자: {{을 성명}}   [[서명:을]]`;

/** 토큰 이름으로 상태를 고른다: done/signed → 완료본, noauth → 본인 확인 없이 바로, 그 밖 → 휴대폰 뒤 4자리 확인 후 서명 */
const signState = new Map<string, boolean>();
const docFor = (token: string): Doc => {
  const done = /done|signed/.test(token) || signState.get(token) === true;
  const start = `${ym(1)}-01`;
  const end = `${addYm(ym(1), 60 - 1)}-${lastDay(addYm(ym(1), 59))}`;
  const owner = ME.ownerName;
  const hqSignedAt = iso(-2, 17, 12);
  const mySignedAt = done ? iso(0, 9, 31) : null;
  return {
    title: `가맹계약 갱신 합의서 (${ME.name.replace('안성깍두기 ', '')})`,
    status: done ? 'SIGNED' : 'SENT',
    statusName: done ? '서명 완료' : '서명 대기',
    body: CONTRACT_BODY,
    fields: {
      '가맹점 상호': ME.name,
      '계약 시작일': start,
      '계약 종료일': end,
      '가맹점 주소': ME.address,
      '월 로열티': '1,100,000원',
      '작성일': `${ymd().slice(0, 4)}년 ${Number(ymd().slice(5, 7))}월 ${Number(ymd().slice(8))}일`,
      '갑 대표자': '안지훈',
      '을 성명': owner,
    },
    inputs: { 을: done ? { '자택 주소': '경기도 평택시 고덕동 101-1201', '비상 연락처': '010-0000-5678' } : { '자택 주소': '경기도 평택시 고덕동 101-1201' } },
    signatures: done ? { 갑: signatureImg('hq-ceo'), 을: signatureImg('owner-contract') } : { 갑: signatureImg('hq-ceo') },
    me: { role: '을', name: owner, signed: done, fields: ['자택 주소', '비상 연락처'], spots: 2 },
    signers: [
      { role: '갑', name: '안지훈', signedAt: hqSignedAt },
      { role: '을', name: owner, signedAt: mySignedAt },
    ],
    docHash: hex(`doc-${token}`),
    hash: done ? hex(`final-${token}`) : null,
    signedAt: mySignedAt,
  };
};

// ── 경로 ────────────────────────────────────────────────
const ok = { ok: true };

export const routes: Route[] = [
  // 발주
  get('owner/orders', (): Home => ({
    store: { id: ME.id, name: ME.name },
    cutoff: cutoff(),
    notice: ORDER_NOTICE,
    products: products(),
    orders: appOrders(),
  })),
  post('owner/orders', (ctx: Ctx) => {
    const items = ((ctx.body?.items ?? []) as { productId: string; qty: number }[]).filter((x) => PRODUCTS.some((p) => p.id === x.productId));
    const d = today();
    orderSeq++;
    const o: Order = {
      id: `po-new-${orderSeq}`,
      no: `A${compact(d)}-${orderSeq}`,
      orderDate: d,
      deliveryDate: nextShip(d),
      status: 'SUBMITTED',
      total: items.reduce((a, x) => a + P(x.productId).price * x.qty, 0),
      hqNote: ctx.body?.memo ? `메모 받았어요: ${String(ctx.body.memo).slice(0, 60)}` : null,
      createdAt: new Date().toISOString(),
      items: items.map((x) => ({ name: P(x.productId).name, qty: x.qty })),
    };
    addedOrders.unshift(o);
    return { id: o.id, no: o.no };
  }),
  post('owner/orders/:id/cancel', (ctx: Ctx) => {
    canceled.add(ctx.params.id);
    return ok;
  }),
  get('owner/orders/history', (): History => ({ today: today(), orders: historyRows() })),

  // 정산
  get('owner/settle', () => settle()),

  // 공지 · 요청
  get('owner/notices', () => noticeData()),
  get('owner/notices/unread', () => ({ unread: noticeData().unread })),
  post('owner/notices/:id/ack', (ctx: Ctx) => {
    const n = notices().find((x) => x.id === ctx.params.id);
    const prev = n?.ack ?? ack0({});
    const op = typeof ctx.body?.opinion === 'string' ? ctx.body.opinion.trim() : '';
    ackOverride.set(ctx.params.id, {
      ...prev,
      readAt: prev.readAt ?? new Date().toISOString(),
      ...(op ? { opinion: op, opinionAt: new Date().toISOString() } : {}),
    });
    return ok;
  }),
  post('owner/notices/:id/sign', (ctx: Ctx) => {
    const n = notices().find((x) => x.id === ctx.params.id);
    const now = new Date().toISOString();
    ackOverride.set(ctx.params.id, {
      ...(n?.ack ?? ack0({})),
      readAt: n?.ack?.readAt ?? now,
      agreedAt: now,
      signerName: String(ctx.body?.name ?? ME.ownerName),
      signature: String(ctx.body?.signature ?? signatureImg('owner-new')),
    });
    return ok;
  }),
  post('owner/notices/:id/disagree', (ctx: Ctx) => {
    const n = notices().find((x) => x.id === ctx.params.id);
    const now = new Date().toISOString();
    ackOverride.set(ctx.params.id, {
      ...(n?.ack ?? ack0({})),
      readAt: n?.ack?.readAt ?? now,
      disagreedAt: now,
      disagreeReason: String(ctx.body?.reason ?? ''),
    });
    return ok;
  }),
  post('owner/requests', (ctx: Ctx) => {
    const r: OwnerRequest = {
      id: `rq-new-${addedRequests.length + 1}`,
      kind: String(ctx.body?.kind ?? '기타'),
      body: String(ctx.body?.body ?? ''),
      status: 'open',
      answer: null,
      answeredAt: null,
      createdAt: new Date().toISOString(),
    };
    addedRequests.unshift(r);
    return r;
  }),

  // 알림 (점주 앱 상단 종)
  get('notifications', () => notes()),
  post('notifications/read', (ctx: Ctx) => {
    const ids = ctx.body?.ids as string[] | undefined;
    if (ids?.length) ids.forEach((i) => readNoteIds.add(i));
    else readNoteIds.add('*');
    return undefined;
  }),

  // 로그인 화면 · 마이
  get('auth/owner/stores', () => BRAND_STORES.filter((s) => s.status !== 'CLOSED').map((s) => ({ id: s.id, name: s.name }))),
  post('auth/owner/account-request', () => ({ ok: true, message: '요청을 받았어요. 본사에서 확인 후 연락드려요.' })),
  post('auth/password', () => ok),
  post('account/delete-request', () => ok),

  // 전자서명 (로그인 없음)
  get('public/sign/:token', (ctx: Ctx): Peek => {
    const d = docFor(ctx.params.token);
    return {
      title: d.title,
      statusName: d.statusName,
      role: d.me.role,
      name: d.me.name,
      needsAuth: !/noauth|done|signed/.test(ctx.params.token) && !signState.get(ctx.params.token),
      signed: d.me.signed,
    };
  }),
  post('public/sign/:token/open', (ctx: Ctx) => docFor(ctx.params.token)),
  post('public/sign/:token', (ctx: Ctx) => {
    signState.set(ctx.params.token, true);
    const d = docFor(ctx.params.token);
    if (ctx.body?.signature) d.signatures['을'] = String(ctx.body.signature);
    if (ctx.body?.inputs && typeof ctx.body.inputs === 'object') d.inputs['을'] = { ...d.inputs['을'], ...ctx.body.inputs };
    return d;
  }),
];
