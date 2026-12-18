/**
 * 물류 · 발주(admin logi) 와 회계(admin acct) 화면의 가짜 API.
 *
 * - 발주: 문 연 매장(OPEN_STORES) × 물류 품목(PRODUCTS) 으로 날마다 만든다. 오늘 · 어제 · 지난 날짜마다 상태가 다르다.
 * - 로열티: 매장 royaltyType / royaltyValue × storeDaySales 월 합계.
 * - 물류비 청구 · 물류 수익: 위 발주에서 계산.
 * - 청구서: 최근 14개월 로열티 · 물류비 + 오픈비 · 기타. 입금 · 취소 등은 메모리에 기억(새로고침 전까지).
 */
import { del, get, patch, post, put, type Ctx, type Route } from '../core';
import {
  OPEN_STORES,
  PRODUCTS,
  STORES,
  addDays,
  addYm,
  daysBetween,
  iso,
  lastDay,
  monthsBetween,
  pick,
  rand,
  rint,
  storeById,
  storeDaySales,
  ym,
  ymd,
  type DemoStore,
} from '../base';

// ───────────────────────── 화면 타입 (admin logi/page.tsx · acct/*.tsx 에서 복사)

type OStatus = 'SUBMITTED' | 'CONFIRMED' | 'SHIPPED' | 'DELIVERED' | 'REJECTED' | 'CANCELED' | 'DRAFT';
interface OrderItem {
  name: string;
  qty: number;
  unit: string | null;
  /** 1개 값 (부가세 포함) */
  price: number | null;
  amount: number;
  /** 데모 내부용: 물류 수익 계산 */
  productId: string;
}
interface Order {
  id: string;
  no: string | null;
  source: 'JETTE' | 'DIRECT';
  type: 'NORMAL' | 'RETURN';
  storeId: string;
  storeName?: string;
  orderDate: string;
  deliveryDate: string | null;
  status: OStatus;
  /** 공급가 (부가세 제외) */
  supply: number;
  vat: number;
  total: number;
  qty: number;
  outQty: number | null;
  memo: string | null;
  hqNote: string | null;
  by: string;
  createdAt: string;
  items: OrderItem[];
}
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
  category: 'REQUIRED' | 'SUPPLY';
  group: string | null;
  price: number;
  vatIncluded: boolean;
  taxable: boolean;
  cost: number | null;
  costEstimated: boolean;
  supplier: string | null;
  active: boolean;
  note: string | null;
  jetteName: string | null;
}

type Kind = 'ROYALTY' | 'SUPPLY' | 'OPEN' | 'ETC';
type BStatus = 'DRAFT' | 'ISSUED' | 'PAID' | 'PARTIAL' | 'CANCELED' | 'OVERDUE';
interface BillBrief {
  id: string;
  no: string;
  amount: number;
  paid: number;
  dueAt: string | null;
  status: BStatus;
}
interface Bill extends BillBrief {
  kind: Kind;
  kindName: string;
  storeId: string;
  storeName: string;
  ownerName: string | null;
  period: string;
  left: number;
  issuedAt: string | null;
  memo: string | null;
  items: { name: string; amount: number; taxable: boolean }[];
  payments: { amount: number; paidAt: string; memo: string | null }[];
}
interface Summary {
  receivable: number;
  openCount: number;
  overdue: number;
  issuedThisMonth: number;
  paidThisMonth: number;
  bank: string | null;
}
interface Settings {
  bank?: string;
  hqBizNo?: string;
  royaltyDueDay: number;
  supplyDueDay: number;
  openFees: { join: number; edu: number; deposit: number };
}
interface RoyRow {
  storeId: string;
  name: string;
  ownerName: string | null;
  sales: number | null;
  salesSource: 'monthly' | 'daily' | null;
  royaltyType: 'RATE' | 'FIXED' | 'NONE';
  royaltyValue: number | null;
  amount: number | null;
  bill: BillBrief | null;
}
interface SupRow {
  storeId: string;
  name: string;
  type: string;
  orders: number;
  amount: number;
  jetteOrders: number;
  jetteAmount: number;
  bill: BillBrief | null;
}
interface TaxRow {
  no: string;
  issuedAt: string;
  storeName: string;
  bizNo: string;
  bizName: string;
  bizOwner: string;
  bizAddress: string;
  bizType: string;
  bizItem: string;
  taxEmail: string;
  item: string;
  supply: number;
  vat: number;
  total: number;
  excluded: number;
}
interface ArRow {
  storeId: string;
  name: string;
  amount: number;
  overdue: number;
  count: number;
}
interface LogiAgg {
  orders: number;
  supply: number;
  knownSupply: number;
  cost: number;
  missingSupply: number;
  estimated: number;
}
interface LogiResp {
  months: ({ ym: string } & Partial<LogiAgg>)[];
  stores: ({ storeId: string; name: string } & LogiAgg)[];
  items: Record<string, { qty: number; supply: number }>;
}
interface Expense {
  id: string;
  period: string;
  category: string;
  amount: number;
  memo: string | null;
  fixed: boolean;
}

// ───────────────────────── 공용 도우미

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const r100 = (n: number) => Math.round(n / 100) * 100;
const r1000 = (n: number) => Math.round(n / 1000) * 1000;
const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);
const DEAD: OStatus[] = ['CANCELED', 'REJECTED'];
const isLive = (o: Order) => !DEAD.includes(o.status) && o.status !== 'DRAFT';
const storeNo = (s: DemoStore) => s.code.slice(2);
const monthEnd = (m: string) => `${m}-${String(lastDay(m)).padStart(2, '0')}`;
const minD = (a: string, b: string) => (a < b ? a : b);

/** "오늘"이 바뀌면 계산해 둔 값을 비운다 */
let cacheDay = '';
const fresh = () => {
  const t = ymd();
  if (t !== cacheDay) {
    cacheDay = t;
    orderCache.clear();
    billCache = null;
  }
};

// ───────────────────────── 물류 품목

const SUPPLIER: Record<string, string> = {
  쭈꾸미: '바다수산',
  육류: '(주)한우리미트',
  해산물: '바다수산',
  소스: '본사 소스 공장 (안성)',
  반찬: '안성 김치협동조합',
  채소: '이천 농산물 도매',
  유제품: '(주)서울치즈유통',
  사이드: '(주)한입만두',
  소모품: '대한포장산업',
};
const COST_RATE: Record<string, number> = {
  'p-01': 0.74, 'p-02': 0.81, 'p-03': 0.78, 'p-04': 0.79, 'p-05': 0.72, 'p-06': 0.58,
  'p-07': 0.69, 'p-08': 0.66, 'p-09': 0.7, 'p-10': 0.83, 'p-11': 0, 'p-12': 0.77,
};
const NOTES: Record<string, string> = {
  'p-01': '매장 대표 품목 · 냉동 보관(-18℃), 해동 후 24시간 내 사용',
  'p-02': '생물 · 받은 날 바로 손질해 주세요',
  'p-03': '냉장 · 3일 내 소진',
  'p-04': '냉장 · 3일 내 소진',
  'p-05': '냉동 · 쭈꾸미새우 · 왕새우 메뉴용',
  'p-06': '본사 비법 양념 · 개봉 후 냉장 2주',
  'p-07': '안성 직송 · 박스당 약 120인분',
  'p-08': '볶음밥 전용 다짐',
  'p-09': '매일 아침 입고 · 당일 사용 권장',
  'p-10': '치즈 추가 메뉴용 · 냉장',
  'p-11': '사이드 메뉴 · 냉동',
  'p-12': '포장 주문용 용기 · 뚜껑 · 비닐 포함',
  'p-13': '여름 한정 메뉴 종료로 판매 중지',
};

const products: Product[] = [
  ...PRODUCTS.map((p) => ({
    id: p.id,
    name: p.name,
    unit: p.unit,
    category: (p.required ? 'REQUIRED' : 'SUPPLY') as Product['category'],
    group: p.category,
    price: p.price,
    vatIncluded: false,
    taxable: !['p-02', 'p-09'].includes(p.id),
    cost: COST_RATE[p.id] ? r100(p.price * COST_RATE[p.id]) : null,
    costEstimated: p.id === 'p-05' || p.id === 'p-12',
    supplier: SUPPLIER[p.category] ?? '제때 (본사 위탁)',
    active: true,
    note: NOTES[p.id] ?? '냉장 보관',
    jetteName: `안성)${p.name.replace(/\s/g, '')}`,
  })),
  {
    id: 'p-13',
    name: '쭈꾸미 원팩 (순한맛) 1kg',
    unit: '팩',
    category: 'SUPPLY',
    group: '쭈꾸미',
    price: 21_500,
    vatIncluded: false,
    taxable: true,
    cost: 16_200,
    costEstimated: false,
    supplier: '바다수산',
    active: false,
    note: NOTES['p-13'],
    jetteName: '안성)쭈꾸미원팩(순한맛)1kg',
  },
];
const productById = (id: string) => products.find((p) => p.id === id);
const gross = (p: Pick<Product, 'price' | 'vatIncluded' | 'taxable'>) => (p.taxable && !p.vatIncluded ? Math.round(p.price * 1.1) : p.price);

// ───────────────────────── 발주

/** 품목별 발주 비중과 꼭 들어가는지 */
const MIX: [string, number, boolean][] = [
  ['p-01', 0.25, true],
  ['p-03', 0.15, true],
  ['p-04', 0.13, true],
  ['p-06', 0.1, true],
  ['p-07', 0.08, true],
  ['p-02', 0.1, false],
  ['p-05', 0.06, false],
  ['p-08', 0.04, false],
  ['p-09', 0.03, false],
  ['p-10', 0.03, false],
  ['p-11', 0.02, false],
  ['p-12', 0.01, false],
];
const MEMOS = [
  '오전 10시 전 도착 부탁드려요',
  '주말 단체 예약 있어서 원팩 넉넉히 넣었어요',
  '뒷문(주방 쪽)으로 배송해 주세요',
  '깍두기 다음 주부터 2박스로 늘려 주세요',
  '지난번 콩나물 상태가 안 좋았어요. 확인 부탁드립니다',
  '브레이크 타임(15:00~16:30)에 받을 수 있어요',
];
const HQ_NOTES_OK = ['우삼겹 입고가 늦어 내일 오후 도착 예정이에요', '소스 신규 로트로 출고됩니다', '배송 기사님 변경 · 도착 전 전화 드려요'];
const HQ_NOTES_REJ = ['양념 소스 재고 부족으로 반려했어요. 내일 오전에 다시 발주 부탁드려요', '같은 날 중복 발주라 한 건만 남기고 반려했어요', '수량이 평소의 5배라 확인 차 반려했어요. 전화 주세요'];
const PROXY_BY = '본사 정우진 (대리 발주)';

/** 품목 합계 → 공급가 · 부가세 · 합계 */
function money(items: OrderItem[]) {
  const total = sum(items.map((i) => i.amount));
  const supply = sum(items.map((i) => (productById(i.productId)?.taxable === false ? i.amount : Math.round(i.amount / 1.1))));
  return { supply, vat: total - supply, total };
}

const orderCache = new Map<string, Order | null>();
const orderPatch = new Map<string, Partial<Order>>();
const orderDeleted = new Set<string>();
const orderCreated: Order[] = [];

function makeItems(seed: string, target: number): OrderItem[] {
  const out: OrderItem[] = [];
  for (const [pid, w, must] of MIX) {
    if (!must && rand(`${seed}${pid}`) < 0.5) continue;
    const p = productById(pid)!;
    const g = gross(p);
    const qty = Math.max(1, Math.round((target * w * (0.75 + rand(`${seed}${pid}q`) * 0.5)) / g));
    out.push({ name: p.name, qty, unit: p.unit, price: g, amount: qty * g, productId: pid });
  }
  return out;
}

/** 매장 s 의 d 날짜 발주 (없으면 null) */
function orderOf(s: DemoStore, d: string): Order | null {
  const key = `${s.id}|${d}`;
  if (orderCache.has(key)) return orderCache.get(key)!;
  const today = ymd();
  let o: Order | null = null;
  const age = dayDiff(today, d);
  const seed = `ord${s.id}${d}`;
  const chance = age === 0 ? 0.62 : 0.66;
  if (d <= today && d >= s.contractStart && s.avgDaily && rand(seed) < chance) {
    const source: Order['source'] = rand(`${seed}src`) < 0.38 ? 'JETTE' : 'DIRECT';
    const r = rand(`${seed}st`);
    let status: OStatus;
    let type: Order['type'] = 'NORMAL';
    if (age === 0) {
      status =
        source === 'JETTE'
          ? r < 0.6 ? 'SUBMITTED' : 'CONFIRMED'
          : r < 0.4 ? 'SUBMITTED' : r < 0.65 ? 'CONFIRMED' : r < 0.78 ? 'DRAFT' : r < 0.9 ? 'CANCELED' : 'REJECTED';
    } else if (age === 1) status = r < 0.25 ? 'CONFIRMED' : r < 0.75 ? 'SHIPPED' : 'DELIVERED';
    else if (age === 2) status = r < 0.2 ? 'SHIPPED' : 'DELIVERED';
    else if (source === 'DIRECT') status = r < 0.05 ? 'CANCELED' : r < 0.09 ? 'REJECTED' : 'DELIVERED';
    else {
      status = 'DELIVERED';
      if (r < 0.04) type = 'RETURN';
    }
    const target = s.avgDaily * 0.45 * (0.7 + rand(`${seed}t`) * 0.6);
    let items = makeItems(seed, target);
    if (type === 'RETURN') {
      const p = productById(pick(`${seed}rp`, ['p-02', 'p-03', 'p-09']))!;
      const qty = rint(`${seed}rq`, 1, 2);
      items = [{ name: p.name, qty, unit: p.unit, price: gross(p), amount: qty * gross(p), productId: p.id }];
    }
    const qty = sum(items.map((i) => i.qty));
    const [hh, mm] = [rint(`${seed}h`, 7, 14), rint(`${seed}m`, 0, 59)];
    const proxy = source === 'DIRECT' && rand(`${seed}px`) < 0.1;
    const ymdC = d.replace(/-/g, '').slice(2);
    const shipped = status === 'SHIPPED' || status === 'DELIVERED';
    o = {
      id: `o-${s.id}-${d}`,
      no: source === 'DIRECT' ? `AK${ymdC}-${storeNo(s)}` : `JT${d.replace(/-/g, '')}${storeNo(s)}${rint(`${seed}j`, 1, 9)}`,
      source,
      type,
      storeId: s.id,
      storeName: s.name,
      orderDate: d,
      deliveryDate: addDays(d, 1),
      status,
      ...money(items),
      qty,
      outQty: shipped ? (source === 'JETTE' && rand(`${seed}out`) < 0.12 ? qty - 1 : qty) : null,
      memo: rand(`${seed}memo`) < 0.3 ? pick(`${seed}mm`, MEMOS) : type === 'RETURN' ? '받은 물건 일부 파손 · 반품 요청' : null,
      hqNote:
        status === 'REJECTED'
          ? pick(`${seed}hr`, HQ_NOTES_REJ)
          : (status === 'CONFIRMED' || status === 'SHIPPED') && rand(`${seed}hn`) < 0.3
            ? pick(`${seed}hn2`, HQ_NOTES_OK)
            : null,
      by: source === 'JETTE' ? '제때 연동' : proxy ? PROXY_BY : `${s.ownerName} 점주`,
      createdAt: source === 'JETTE' ? iso(-age, 15, rint(`${seed}jm`, 5, 40)) : iso(-age, hh, mm),
      items,
    };
  }
  orderCache.set(key, o);
  return o;
}

const applyOrder = (o: Order): Order | null => (orderDeleted.has(o.id) ? null : { ...o, ...orderPatch.get(o.id) });

/** from ~ to 사이 모든 발주 (최근 것 먼저) */
function ordersIn(from: string, to: string, storeId?: string): Order[] {
  fresh();
  const today = ymd();
  const out: Order[] = [];
  const ss = OPEN_STORES.filter((s) => !storeId || s.id === storeId);
  for (const d of daysBetween(from, minD(to, today))) {
    for (const s of ss) {
      const o = orderOf(s, d);
      const x = o && applyOrder(o);
      if (x) out.push(x);
    }
  }
  for (const o of orderCreated) if (o.orderDate >= from && o.orderDate <= to && (!storeId || o.storeId === storeId)) out.push({ ...o, ...orderPatch.get(o.id) });
  return out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}
const monthOrders = (m: string) => ordersIn(`${m}-01`, monthEnd(m));

function findOrder(id: string): Order | null {
  fresh();
  const c = orderCreated.find((o) => o.id === id);
  if (c) return { ...c, ...orderPatch.get(id) };
  const m = /^o-(st-\d+)-(\d{4}-\d{2}-\d{2})$/.exec(id);
  if (!m) return null;
  const o = orderOf(storeById(m[1]), m[2]);
  return o && applyOrder(o);
}

function cutoff(): Cutoff {
  const closeAt = iso(0, 15, 0);
  const now = Date.now();
  return { today: ymd(), open: now >= Date.parse(iso(0, 0, 0)) && now < Date.parse(closeAt), cutoffHour: 15, closeAt, deliveryDate: ymd(1) };
}

let orderSettings = {
  notice:
    '[발주 안내] 발주 마감은 매일 오후 3시, 배송은 다음 날 오전입니다.\n· 12월 24일 · 31일은 오후 1시 조기 마감합니다.\n· 쭈꾸미 원팩(양념)은 1월부터 공급가가 팩당 500원 오릅니다.\n· 품목 문의: 물류 담당 정우진 (내선 205)',
};

// ───────────────────────── 로열티 · 물류비 집계

const FRANCHISE_ROWS = () => STORES.filter((s) => s.type === 'FRANCHISE' && s.status !== 'CLOSED');

function monthSales(s: DemoStore, m: string) {
  return sum(daysBetween(`${m}-01`, minD(monthEnd(m), ymd())).map((d) => storeDaySales(s, d)));
}
function royaltyAmount(s: DemoStore, m: string): { sales: number | null; amount: number | null } {
  if (s.status === 'PREPARING' || m < s.contractStart.slice(0, 7) || m > ym()) return { sales: null, amount: null };
  const sales = monthSales(s, m);
  if (!sales) return { sales: null, amount: null };
  const amount = s.royaltyType === 'RATE' ? Math.round((sales * s.royaltyValue) / 100 / 10) * 10 : s.royaltyType === 'FIXED' ? s.royaltyValue : 0;
  return { sales, amount };
}
interface SupAgg {
  orders: number;
  amount: number;
  jetteOrders: number;
  jetteAmount: number;
  list: Order[];
}
function supplyOf(s: DemoStore, m: string, all: Order[]): SupAgg {
  const os = all.filter((o) => o.storeId === s.id && isLive(o));
  const app = os.filter((o) => o.source === 'DIRECT');
  const jt = os.filter((o) => o.source === 'JETTE');
  return { orders: app.length, amount: sum(app.map((o) => o.total)), jetteOrders: jt.length, jetteAmount: sum(jt.map((o) => o.total)), list: app };
}

// ───────────────────────── 청구서

let settings: Settings = {
  bank: '농협 351-0000-1234-56 / (주)푸름에프엔비',
  hqBizNo: '135-86-27419',
  royaltyDueDay: 5,
  supplyDueDay: 10,
  openFees: { join: 5_500_000, edu: 2_200_000, deposit: 5_000_000 },
};
const KIND_NAME: Record<Kind, string> = { ROYALTY: '로열티', SUPPLY: '물류비', OPEN: '오픈비', ETC: '기타' };
const PREFIX: Record<Kind, string> = { ROYALTY: 'RY', SUPPLY: 'SP', OPEN: 'OP', ETC: 'ET' };
const billNo = (k: Kind, period: string, s: DemoStore) => `${PREFIX[k]}${period.slice(2, 4)}${period.slice(5)}-${storeNo(s)}`;

function finishBill(b: Omit<Bill, 'paid' | 'left' | 'status'> & { status?: BStatus }): Bill {
  const paid = sum(b.payments.map((p) => p.amount));
  const left = b.status === 'CANCELED' ? 0 : Math.max(0, b.amount - paid);
  let status: BStatus = b.status ?? 'ISSUED';
  if (status !== 'CANCELED' && status !== 'DRAFT') {
    status = left === 0 ? 'PAID' : paid > 0 ? 'PARTIAL' : b.dueAt && b.dueAt < ymd() ? 'OVERDUE' : 'ISSUED';
  }
  return { ...b, paid, left, status };
}

/** 몇 달 전 청구냐에 따라 입금 모양을 정한다 */
function paymentsFor(seed: string, s: DemoStore, ago: number, amount: number, due: string) {
  const today = ymd();
  const r = rand(`${seed}pay`);
  const at = (k: number) => minD(addDays(due, -rint(`${seed}d${k}`, 0, 4)), today);
  const full = () =>
    r < 0.2
      ? [
          { amount: r1000(amount * 0.6), paidAt: at(1), memo: '1차 입금' },
          { amount: amount - r1000(amount * 0.6), paidAt: minD(addDays(at(1), 6), today), memo: '잔액 입금' },
        ]
      : [{ amount, paidAt: at(0), memo: rand(`${seed}memo`) < 0.5 ? `${s.ownerName} 계좌 입금` : null }];
  const half = () => [{ amount: r1000(amount * 0.5), paidAt: at(2), memo: '일부 먼저 입금 · 나머지 다음 주' }];
  if (s.id === 'st-12' && ago <= 3) return ago === 3 ? half() : [];
  if (ago >= 3) return full();
  if (ago === 2) return r < 0.1 ? half() : full();
  if (due > today) return r < 0.3 ? full() : [];
  return r < 0.55 ? full() : r < 0.7 ? half() : [];
}

let billCache: Bill[] | null = null;
const billPatch = new Map<string, Bill>();
const billCreated: Bill[] = [];

function baseBills(): Bill[] {
  fresh();
  if (billCache) return billCache;
  const out: Bill[] = [];
  for (let ago = 14; ago >= 1; ago--) {
    const m = ym(-ago);
    const next = addYm(m, 1);
    const issuedAt = minD(`${next}-01`, ymd());
    // 로열티
    for (const s of FRANCHISE_ROWS()) {
      const { amount } = royaltyAmount(s, m);
      if (!amount) continue;
      const due = `${next}-${String(settings.royaltyDueDay).padStart(2, '0')}`;
      const seed = `roy${s.id}${m}`;
      const canceled = s.id === 'st-07' && ago === 6;
      out.push(
        finishBill({
          id: `b-roy-${s.id}-${m}`,
          no: billNo('ROYALTY', m, s),
          kind: 'ROYALTY',
          kindName: KIND_NAME.ROYALTY,
          storeId: s.id,
          storeName: s.name,
          ownerName: s.ownerName,
          period: m,
          amount,
          dueAt: due,
          issuedAt,
          memo: canceled ? '매출 집계 오류로 취소 · 수기로 다시 받음' : s.royaltyType === 'FIXED' ? '정액 로열티 (계약 특약)' : null,
          items: [{ name: s.royaltyType === 'RATE' ? `${m} 로열티 (월매출 × ${s.royaltyValue}%)` : `${m} 로열티 (정액)`, amount, taxable: true }],
          payments: canceled ? [] : paymentsFor(seed, s, ago, amount, due),
          status: canceled ? 'CANCELED' : undefined,
        }),
      );
    }
    // 물류비 (앱 발주분)
    const all = monthOrders(m);
    for (const s of OPEN_STORES) {
      const a = supplyOf(s, m, all);
      if (!a.amount) continue;
      const due = `${next}-${String(settings.supplyDueDay).padStart(2, '0')}`;
      out.push(
        finishBill({
          id: `b-sup-${s.id}-${m}`,
          no: billNo('SUPPLY', m, s),
          kind: 'SUPPLY',
          kindName: KIND_NAME.SUPPLY,
          storeId: s.id,
          storeName: s.name,
          ownerName: s.ownerName,
          period: m,
          amount: a.amount,
          dueAt: due,
          issuedAt,
          memo: s.type === 'DIRECT' ? '직영점 내부 정산' : null,
          items: a.list
            .slice()
            .sort((x, y) => (x.orderDate < y.orderDate ? -1 : 1))
            .map((o) => ({ name: `${o.orderDate} 발주 ${o.no}`, amount: o.total, taxable: true })),
          payments: paymentsFor(`sup${s.id}${m}`, s, ago, a.amount, due),
        }),
      );
    }
  }
  // 오픈비 · 기타
  const st16 = storeById('st-16');
  const st17 = storeById('st-17');
  const fees = settings.openFees;
  const openItems = [
    { name: '가맹비', amount: fees.join, taxable: true },
    { name: '교육비', amount: fees.edu, taxable: true },
    { name: '계약이행보증금', amount: fees.deposit, taxable: false },
  ];
  const openTotal = sum(openItems.map((i) => i.amount));
  out.push(
    finishBill({
      id: 'b-open-st-16',
      no: billNo('OPEN', ym(-3), st16),
      kind: 'OPEN',
      kindName: KIND_NAME.OPEN,
      storeId: st16.id,
      storeName: st16.name,
      ownerName: st16.ownerName,
      period: ym(-3),
      amount: openTotal,
      dueAt: `${ym(-3)}-20`,
      issuedAt: `${ym(-3)}-08`,
      memo: '가맹계약 체결 · 1월 오픈 예정',
      items: openItems,
      payments: [
        { amount: fees.join + fees.deposit, paidAt: `${ym(-3)}-18`, memo: '계약일 입금' },
        { amount: fees.edu, paidAt: `${ym(-1)}-04`, memo: '교육 시작 전 입금' },
      ],
    }),
    finishBill({
      id: 'b-open-st-17',
      no: billNo('OPEN', ym(), st17),
      kind: 'OPEN',
      kindName: KIND_NAME.OPEN,
      storeId: st17.id,
      storeName: st17.name,
      ownerName: st17.ownerName,
      period: ym(),
      amount: openTotal,
      dueAt: ymd(9),
      issuedAt: ymd(-5),
      memo: '2월 오픈 예정 · 보증금 먼저 받음',
      items: openItems,
      payments: [{ amount: fees.deposit, paidAt: ymd(-2), memo: '보증금 입금' }],
    }),
    finishBill({
      id: 'b-etc-st-07',
      no: billNo('ETC', ym(-4), storeById('st-07')),
      kind: 'ETC',
      kindName: KIND_NAME.ETC,
      storeId: 'st-07',
      storeName: storeById('st-07').name,
      ownerName: storeById('st-07').ownerName,
      period: ym(-4),
      amount: 1_650_000,
      dueAt: `${ym(-4)}-25`,
      issuedAt: `${ym(-4)}-11`,
      memo: '본사가 먼저 낸 공사비 정산',
      items: [{ name: '간판 LED 교체 공사비 (본사 대납분)', amount: 1_650_000, taxable: true }],
      payments: [{ amount: 1_650_000, paidAt: `${ym(-4)}-22`, memo: null }],
    }),
    finishBill({
      id: 'b-etc-st-09',
      no: billNo('ETC', ym(), storeById('st-09')),
      kind: 'ETC',
      kindName: KIND_NAME.ETC,
      storeId: 'st-09',
      storeName: storeById('st-09').name,
      ownerName: storeById('st-09').ownerName,
      period: ym(),
      amount: 484_000,
      dueAt: ymd(6),
      issuedAt: ymd(-3),
      memo: '연말 프로모션 공동 판촉물',
      items: [
        { name: '판촉 전단 3,000부', amount: 264_000, taxable: true },
        { name: '매장 배너 2개', amount: 220_000, taxable: true },
      ],
      payments: [],
    }),
    finishBill({
      id: 'b-etc-st-12',
      no: billNo('ETC', ym(), storeById('st-12')),
      kind: 'ETC',
      kindName: KIND_NAME.ETC,
      storeId: 'st-12',
      storeName: storeById('st-12').name,
      ownerName: storeById('st-12').ownerName,
      period: ym(),
      amount: 330_000,
      dueAt: ymd(14),
      issuedAt: null,
      memo: '위생 점검 결과 확인 후 발행 예정',
      items: [{ name: '위생 재교육비 (2명)', amount: 330_000, taxable: true }],
      payments: [],
      status: 'DRAFT',
    }),
  );
  billCache = out;
  return out;
}

function allBills(): Bill[] {
  const base = baseBills().map((b) => billPatch.get(b.id) ?? b);
  return [...base, ...billCreated.map((b) => billPatch.get(b.id) ?? b)].sort((a, b) =>
    (b.issuedAt ?? '9999') + b.no > (a.issuedAt ?? '9999') + a.no ? 1 : -1,
  );
}
const findBill = (id: string) => allBills().find((b) => b.id === id) ?? null;
const brief = (b: Bill | undefined | null): BillBrief | null => (b ? { id: b.id, no: b.no, amount: b.amount, paid: b.paid, dueAt: b.dueAt, status: b.status } : null);
const billFor = (bills: Bill[], kind: Kind, storeId: string, period: string) =>
  bills.find((b) => b.kind === kind && b.storeId === storeId && b.period === period && b.status !== 'CANCELED') ??
  bills.find((b) => b.kind === kind && b.storeId === storeId && b.period === period);
const openBill = (b: Bill) => b.status !== 'CANCELED' && b.status !== 'DRAFT' && b.left > 0;

function royaltyRows(m: string): RoyRow[] {
  const bills = allBills();
  return FRANCHISE_ROWS().map((s) => {
    const { sales, amount } = royaltyAmount(s, m);
    return {
      storeId: s.id,
      name: s.name,
      ownerName: s.ownerName,
      sales,
      salesSource: sales == null ? null : m === ym() || s.posVendor === 'OKPOS' ? 'daily' : 'monthly',
      royaltyType: s.royaltyType,
      royaltyValue: s.royaltyValue,
      amount,
      bill: brief(billFor(bills, 'ROYALTY', s.id, m)),
    };
  });
}
function supplyRows(m: string): SupRow[] {
  const bills = allBills();
  const all = monthOrders(m);
  return OPEN_STORES.map((s) => {
    const a = supplyOf(s, m, all);
    return {
      storeId: s.id,
      name: s.name,
      type: s.type,
      orders: a.orders,
      amount: a.amount,
      jetteOrders: a.jetteOrders,
      jetteAmount: a.jetteAmount,
      bill: brief(billFor(bills, 'SUPPLY', s.id, m)),
    };
  });
}

let createdSeq = 0;
function newBill(kind: Kind, s: DemoStore, period: string, items: Bill['items'], dueAt: string, memo: string | null = null): Bill {
  const b = finishBill({
    id: `b-new-${++createdSeq}-${Date.now().toString(36)}`,
    no: `${billNo(kind, period, s)}-${createdSeq}`,
    kind,
    kindName: KIND_NAME[kind],
    storeId: s.id,
    storeName: s.name,
    ownerName: s.ownerName,
    period,
    amount: sum(items.map((i) => i.amount)),
    dueAt,
    issuedAt: ymd(),
    memo,
    items,
    payments: [],
  });
  billCreated.push(b);
  return b;
}

// ───────────────────────── 물류 수익

function logiAgg(os: Order[], est: number | null): LogiAgg {
  const live = os.filter(isLive);
  const a: LogiAgg = { orders: live.length, supply: 0, knownSupply: 0, cost: 0, missingSupply: 0, estimated: 0 };
  const estSet = new Set<string>();
  for (const o of live)
    for (const it of o.items) {
      const p = productById(it.productId);
      const supply = it.qty * (p?.price ?? Math.round(it.amount / 1.1));
      a.supply += supply;
      const c = p?.cost ?? (est ? Math.round(((p?.price ?? 0) * est) / 100) : null);
      if (c == null || !p) a.missingSupply += supply;
      else {
        if (p.cost == null || p.costEstimated) estSet.add(p.id);
        a.knownSupply += supply;
        a.cost += c * it.qty;
      }
    }
  a.estimated = estSet.size;
  return a;
}

// ───────────────────────── 비용

const EXP_PLAN: { category: string; memo: string | null; fixed: boolean; base: number; spread: number; chance?: number }[] = [
  { category: '인건비', memo: '본사 직원 급여 (6명)', fixed: true, base: 24_600_000, spread: 0 },
  { category: '인건비', memo: '슈퍼바이저 출장비 · 식대', fixed: false, base: 1_300_000, spread: 0.35 },
  { category: '임대료', memo: '본사 사무실 · 안성 창고 임대료', fixed: true, base: 3_850_000, spread: 0 },
  { category: '마케팅 · 광고', memo: '네이버 · 인스타 광고비', fixed: false, base: 5_200_000, spread: 0.4 },
  { category: '마케팅 · 광고', memo: '체험단 · 블로그 리뷰', fixed: false, base: 1_600_000, spread: 0.5, chance: 0.7 },
  { category: '물류 운송비', memo: '냉동 탑차 운송 (한결물류)', fixed: true, base: 6_400_000, spread: 0.12 },
  { category: '물품 매입(물류 외)', memo: '판촉물 · 유니폼 제작', fixed: false, base: 1_900_000, spread: 0.5, chance: 0.6 },
  { category: '세금 · 공과금', memo: '4대보험 회사 부담분', fixed: true, base: 2_180_000, spread: 0 },
  { category: '세금 · 공과금', memo: null, fixed: false, base: 640_000, spread: 0.4 },
  { category: '수수료 · 이자', memo: '법인카드 · 이체 수수료', fixed: false, base: 420_000, spread: 0.4 },
  { category: '수수료 · 이자', memo: '운영자금 대출 이자', fixed: true, base: 1_150_000, spread: 0 },
  { category: '기타', memo: '사무용품 · 다과', fixed: false, base: 380_000, spread: 0.5 },
  { category: '기타', memo: null, fixed: false, base: 520_000, spread: 0.6, chance: 0.5 },
];
const expCreated: Expense[] = [];
const expDeleted = new Set<string>();

function expensesOf(m: string): Expense[] {
  if (m > ym()) return expCreated.filter((e) => e.period === m && !expDeleted.has(e.id));
  const cur = m === ym();
  const base: Expense[] = EXP_PLAN.flatMap((p, i) => {
    const seed = `exp${m}${i}`;
    if (p.chance != null && rand(seed) > p.chance) return [];
    if (cur && !p.fixed && rand(`${seed}cur`) < 0.35) return []; // 이번 달은 아직 덜 들어옴
    const amount = r1000(p.base * (1 + (rand(`${seed}a`) - 0.5) * 2 * p.spread));
    return [{ id: `ex-${m}-${i}`, period: m, category: p.category, amount, memo: p.memo, fixed: p.fixed }];
  });
  return [...base, ...expCreated.filter((e) => e.period === m)].filter((e) => !expDeleted.has(e.id));
}

// ───────────────────────── 회계 입력값 (acct/inputs)

function defaultInputs(): Record<string, unknown> {
  const directCost = (ago: number) => {
    const m = ym(-ago);
    const s = sum(OPEN_STORES.filter((x) => x.type === 'DIRECT').map((x) => monthSales(x, m)));
    return Math.round((s * (0.83 + rand(`dc${m}`) * 0.04)) / 1e4);
  };
  const opl: Record<string, { labor?: number; rent?: number; util?: number }> = {};
  FRANCHISE_ROWS()
    .filter((s) => s.status !== 'PREPARING')
    .forEach((s, i) => {
      if (i % 4 === 3) return; // 몇 곳은 아직 입력 전 (추정으로 보임)
      opl[s.id] = {
        labor: rint(`opl${s.id}l`, 18, 28) * 50,
        rent: rint(`opl${s.id}r`, 5, 12) * 50,
        ...(i % 3 === 0 ? {} : { util: rint(`opl${s.id}u`, 25, 60) * 10 }),
      };
    });
  return {
    pl: { margin: 15, cost: { [ym(-1)]: directCost(1), [ym(-2)]: directCost(2), [ym(-3)]: directCost(3) } },
    logiFee: { rate: 8, est: null },
    sim: { mg: 12, fixed: null, openFee: 770 },
    opl,
    oplSim: { sales: 9000, rent: 450, labor: 1100, invest: 18500, py: 40 },
  };
}
let inputs: Record<string, unknown> | null = null;

// ───────────────────────── 경로

const q = (c: Ctx, k: string) => c.query.get(k) ?? '';
const periodOf = (c: Ctx) => (/^\d{4}-\d{2}$/.test(q(c, 'period')) ? q(c, 'period') : ym());

export const routes: Route[] = [
  // ── 발주
  get('orders/settings', () => orderSettings),
  put('orders/settings', (c: Ctx) => {
    orderSettings = { ...orderSettings, ...(c.body ?? {}) };
    return orderSettings;
  }),
  get('orders', (c: Ctx) => {
    const from = /^\d{4}-\d{2}-\d{2}$/.test(q(c, 'from')) ? q(c, 'from') : ymd(-60);
    const to = /^\d{4}-\d{2}-\d{2}$/.test(q(c, 'to')) ? q(c, 'to') : ymd();
    return { cutoff: cutoff(), orders: ordersIn(from, to, q(c, 'storeId') || undefined) };
  }),
  post('orders', (c: Ctx) => {
    fresh();
    const s = storeById(c.body?.storeId);
    const items: OrderItem[] = ((c.body?.items ?? []) as { productId: string; qty: number }[]).flatMap((x) => {
      const p = productById(x.productId);
      return p ? [{ name: p.name, qty: x.qty, unit: p.unit, price: gross(p), amount: x.qty * gross(p), productId: p.id }] : [];
    });
    const n = orderCreated.length + 1;
    const o: Order = {
      id: `o-new-${n}-${Date.now().toString(36)}`,
      no: `AK${ymd().replace(/-/g, '').slice(2)}-${storeNo(s)}P${n}`,
      source: 'DIRECT',
      type: 'NORMAL',
      storeId: s.id,
      storeName: s.name,
      orderDate: ymd(),
      deliveryDate: ymd(1),
      status: 'SUBMITTED',
      ...money(items),
      qty: sum(items.map((i) => i.qty)),
      outQty: null,
      memo: c.body?.memo || null,
      hqNote: null,
      by: PROXY_BY,
      createdAt: new Date().toISOString(),
      items,
    };
    orderCreated.push(o);
    return o;
  }),
  get('orders/:id', (c: Ctx) => findOrder(c.params.id) ?? findOrder(`o-${OPEN_STORES[0].id}-${ymd(-1)}`)),
  del('orders/:id', (c: Ctx) => {
    orderDeleted.add(c.params.id);
    return { ok: true };
  }),
  post('orders/:id/cancel', (c: Ctx) => {
    orderPatch.set(c.params.id, { ...orderPatch.get(c.params.id), status: 'CANCELED', hqNote: '본사에서 대신 취소했어요' });
    return { ok: true, ...findOrder(c.params.id) };
  }),
  patch('orders/:id/status', (c: Ctx) => {
    const status = c.body?.status as OStatus;
    const prev = findOrder(c.params.id);
    orderPatch.set(c.params.id, {
      ...orderPatch.get(c.params.id),
      status,
      ...(c.body?.note ? { hqNote: String(c.body.note) } : {}),
      ...((status === 'SHIPPED' || status === 'DELIVERED') && prev ? { outQty: prev.qty } : {}),
    });
    return { ok: true, ...findOrder(c.params.id) };
  }),

  // ── 품목
  get('products', () => products),
  post('products', (c: Ctx) => {
    const p: Product = {
      id: `p-new-${products.length + 1}`,
      name: c.body?.name ?? '새 품목',
      unit: c.body?.unit ?? '개',
      category: c.body?.category ?? 'SUPPLY',
      group: c.body?.group ?? '기타',
      price: Number(c.body?.price) || 0,
      vatIncluded: !!c.body?.vatIncluded,
      taxable: c.body?.taxable ?? true,
      cost: c.body?.cost ?? null,
      costEstimated: false,
      supplier: c.body?.supplier ?? '제때 (본사 위탁)',
      active: c.body?.active ?? true,
      note: c.body?.note ?? null,
      jetteName: null,
    };
    products.push(p);
    return p;
  }),
  patch('products/:id', (c: Ctx) => {
    const p = productById(c.params.id);
    if (!p) return { ok: true };
    Object.assign(p, c.body ?? {});
    if (c.body && 'cost' in c.body) p.costEstimated = false;
    return p;
  }),

  // ── 회계 입력값 · 물류 수익 · 비용
  get('acct/inputs', () => (inputs ??= defaultInputs())),
  put('acct/inputs/:key', (c: Ctx) => {
    inputs ??= defaultInputs();
    inputs[c.params.key] = c.body?.value;
    return { ok: true };
  }),
  get('acct/logi', (c: Ctx): LogiResp => {
    const to = /^\d{4}-\d{2}$/.test(q(c, 'to')) ? q(c, 'to') : ym();
    const from = /^\d{4}-\d{2}$/.test(q(c, 'from')) ? q(c, 'from') : addYm(to, -5);
    const est = Number(q(c, 'est')) || null;
    const months = monthsBetween(from, to).map((m) => ({ ym: m, ...(m > ym() ? {} : logiAgg(monthOrders(m), est)) }));
    const cur = monthOrders(to);
    const stores = OPEN_STORES.map((s) => ({ storeId: s.id, name: s.name, ...logiAgg(cur.filter((o) => o.storeId === s.id), est) })).filter((x) => x.orders > 0);
    const items: LogiResp['items'] = {};
    for (const o of ordersIn(`${addYm(to, -2)}-01`, monthEnd(to)).filter(isLive))
      for (const it of o.items) {
        const p = productById(it.productId);
        const x = (items[it.productId] ??= { qty: 0, supply: 0 });
        x.qty += it.qty;
        x.supply += it.qty * (p?.price ?? 0);
      }
    return { months, stores, items };
  }),
  get('acct/expenses/totals', (c: Ctx) => {
    const from = /^\d{4}-\d{2}$/.test(q(c, 'from')) ? q(c, 'from') : addYm(ym(), -23);
    const to = /^\d{4}-\d{2}$/.test(q(c, 'to')) ? q(c, 'to') : ym();
    const out: Record<string, number> = {};
    for (const m of monthsBetween(from, to)) {
      const t = sum(expensesOf(m).map((e) => e.amount));
      if (t) out[m] = t;
    }
    return out;
  }),
  get('acct/expenses', (c: Ctx) => expensesOf(periodOf(c))),
  post('acct/expenses/copy-fixed', (c: Ctx) => {
    const m = /^\d{4}-\d{2}$/.test(c.body?.period ?? '') ? (c.body.period as string) : ym();
    const have = expensesOf(m);
    const fixed = EXP_PLAN.filter((p) => p.fixed);
    let added = 0;
    for (const p of fixed) {
      if (have.some((e) => e.fixed && e.memo === p.memo)) continue;
      expCreated.push({ id: `ex-new-${expCreated.length + 1}-${Date.now().toString(36)}`, period: m, category: p.category, amount: p.base, memo: p.memo, fixed: true });
      added++;
    }
    return { added, skipped: fixed.length - added };
  }),
  post('acct/expenses', (c: Ctx) => {
    const e: Expense = {
      id: `ex-new-${expCreated.length + 1}-${Date.now().toString(36)}`,
      period: c.body?.period ?? ym(),
      category: c.body?.category ?? '기타',
      amount: Number(c.body?.amount) || 0,
      memo: c.body?.memo || null,
      fixed: !!c.body?.fixed,
    };
    expCreated.push(e);
    return e;
  }),
  del('acct/expenses/:id', (c: Ctx) => {
    expDeleted.add(c.params.id);
    return { ok: true };
  }),

  // ── 청구 · 정산
  get('billing/settings', () => settings),
  put('billing/settings', (c: Ctx) => {
    settings = { ...settings, ...(c.body ?? {}) };
    return settings;
  }),
  get('billing/summary', (): Summary => {
    const bills = allBills();
    const open = bills.filter(openBill);
    const cur = ym();
    return {
      receivable: sum(open.map((b) => b.left)),
      openCount: open.length,
      overdue: open.filter((b) => b.status === 'OVERDUE').length,
      issuedThisMonth: sum(bills.filter((b) => b.status !== 'CANCELED' && (b.issuedAt ?? '').startsWith(cur)).map((b) => b.amount)),
      paidThisMonth: sum(bills.flatMap((b) => b.payments).filter((p) => p.paidAt.startsWith(cur)).map((p) => p.amount)),
      bank: settings.bank ?? null,
    };
  }),
  get('billing/royalty', (c: Ctx) => {
    const m = periodOf(c);
    return { due: `${addYm(m, 1)}-${String(settings.royaltyDueDay).padStart(2, '0')}`, rows: royaltyRows(m) };
  }),
  get('billing/supply', (c: Ctx) => {
    const m = periodOf(c);
    return { due: `${addYm(m, 1)}-${String(settings.supplyDueDay).padStart(2, '0')}`, rows: supplyRows(m) };
  }),
  post('billing/issue', (c: Ctx) => {
    const kind = (c.body?.kind ?? 'ROYALTY') as Kind;
    const m = /^\d{4}-\d{2}$/.test(c.body?.period ?? '') ? (c.body.period as string) : ym(-1);
    const only = c.body?.storeId as string | undefined;
    const made: string[] = [];
    const dueDay = kind === 'SUPPLY' ? settings.supplyDueDay : settings.royaltyDueDay;
    const due = `${addYm(m, 1)}-${String(dueDay).padStart(2, '0')}`;
    if (kind === 'ROYALTY') {
      for (const r of royaltyRows(m)) {
        if (r.bill || !r.amount || (only && r.storeId !== only)) continue;
        made.push(newBill('ROYALTY', storeById(r.storeId), m, [{ name: `${m} 로열티`, amount: r.amount, taxable: true }], due).no);
      }
    } else if (kind === 'SUPPLY') {
      for (const r of supplyRows(m)) {
        if (r.bill || !r.amount || (only && r.storeId !== only)) continue;
        const list = monthOrders(m).filter((o) => o.storeId === r.storeId && o.source === 'DIRECT' && isLive(o));
        made.push(newBill('SUPPLY', storeById(r.storeId), m, list.map((o) => ({ name: `${o.orderDate} 발주 ${o.no}`, amount: o.total, taxable: true })), due).no);
      }
    }
    return { made };
  }),
  post('billing/manual', (c: Ctx) => {
    const s = storeById(c.body?.storeId);
    const items = ((c.body?.items ?? []) as Bill['items']).filter(Boolean);
    return newBill((c.body?.kind ?? 'OPEN') as Kind, s, ym(), items.length ? items : [{ name: '기타 청구', amount: 100_000, taxable: true }], c.body?.dueAt ?? ymd(7));
  }),
  get('billing/bills', (c: Ctx) => {
    const f = q(c, 'filter') || 'all';
    const bills = allBills();
    if (f === 'open') return bills.filter((b) => b.status !== 'CANCELED' && b.left > 0);
    if (f === 'paid') return bills.filter((b) => b.status === 'PAID');
    return bills;
  }),
  get('billing/bills/:id', (c: Ctx) => findBill(c.params.id) ?? allBills()[0]),
  post('billing/bills/:id/pay', (c: Ctx) => {
    const b = findBill(c.params.id);
    if (!b) return { ok: true };
    const amount = Number(c.body?.amount) || b.left;
    const nb = finishBill({ ...b, status: undefined, payments: [...b.payments, { amount, paidAt: c.body?.paidAt || ymd(), memo: '입금 확인 (본사)' }] });
    billPatch.set(b.id, nb);
    return nb;
  }),
  post('billing/bills/:id/unpay', (c: Ctx) => {
    const b = findBill(c.params.id);
    if (!b) return { ok: true };
    const nb = finishBill({ ...b, status: undefined, payments: [] });
    billPatch.set(b.id, nb);
    return nb;
  }),
  post('billing/bills/:id/cancel', (c: Ctx) => {
    const b = findBill(c.params.id);
    if (!b) return { ok: true };
    const nb = finishBill({ ...b, status: 'CANCELED', payments: [] });
    billPatch.set(b.id, nb);
    return nb;
  }),
  get('billing/receivables', (): ArRow[] => {
    const map = new Map<string, ArRow>();
    for (const b of allBills().filter(openBill)) {
      const r = map.get(b.storeId) ?? { storeId: b.storeId, name: b.storeName, amount: 0, overdue: 0, count: 0 };
      r.amount += b.left;
      if (b.status === 'OVERDUE') r.overdue += b.left;
      r.count++;
      map.set(b.storeId, r);
    }
    return [...map.values()].sort((a, b) => b.amount - a.amount);
  }),
  get('billing/tax', (c: Ctx) => {
    const m = periodOf(c);
    const rows: TaxRow[] = allBills()
      .filter((b) => b.status !== 'CANCELED' && b.status !== 'DRAFT' && (b.issuedAt ?? '').startsWith(m))
      .map((b) => {
        const s = storeById(b.storeId);
        const taxable = sum(b.items.filter((i) => i.taxable).map((i) => i.amount));
        const excluded = sum(b.items.filter((i) => !i.taxable).map((i) => i.amount));
        const supply = Math.round(taxable / 1.1);
        const noBiz = s.status === 'PREPARING' && s.id === 'st-17'; // 오픈 준비 매장: 사업자등록 전
        return {
          no: b.no,
          issuedAt: b.issuedAt!,
          storeName: b.storeName,
          bizNo: noBiz ? '' : s.bizNo,
          bizName: s.bizName,
          bizOwner: s.bizOwner,
          bizAddress: s.bizAddress,
          bizType: s.bizType,
          bizItem: s.bizItem,
          taxEmail: s.taxEmail,
          item: b.kind === 'SUPPLY' ? `${b.period} 물류비 (발주 ${b.items.length}건)` : b.kind === 'ROYALTY' ? `${b.period} 로열티` : b.items.filter((i) => i.taxable).map((i) => i.name).join(', '),
          supply,
          vat: taxable - supply,
          total: taxable,
          excluded,
        };
      });
    return { hqBizNo: settings.hqBizNo ?? null, rows };
  }),
];
