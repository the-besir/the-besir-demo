/**
 * 운영 화면 데모 데이터: 매장 점검(inspections) · 점주 소통(notices · owner-requests) · 가맹 개설(leads)
 * · 계약서(contracts) · 승인함(approvals) · 루틴(routines).
 * 화면 타입은 admin/src/app/(console)/{sv,notice,open,contract,approvals,routines} 에서 그대로 옮겼다.
 */
import { del, get, patch, post, type Ctx, type Route } from '../core';
import { officeDecide } from './ai';
import {
  BRAND_STORES,
  HQ_PEOPLE,
  ME_HQ,
  OPEN_STORES,
  PRODUCTS,
  STORES,
  addDays,
  ago,
  img,
  iso,
  pick,
  rand,
  rint,
  shortName,
  storeById,
  ym,
  ymd,
  type DemoStore,
} from '../base';

// ── 공용 도우미 ──────────────────────────────────────────
const TODAY = () => ymd();
/** YYYY-MM-DD → 오늘에서 며칠 떨어졌는지 */
const off = (d: string) => Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${ymd()}T00:00:00Z`)) / 86_400_000);
/** YYYY-MM-DD 날짜의 hh:mm ISO */
const isoAt = (d: string, hh = 10, mm = 0) => iso(off(d), hh, mm);
const hex = (seed: string, n = 64) => {
  let s = '';
  for (let i = 0; s.length < n; i++) s += Math.floor(rand(`${seed}#${i}`) * 16).toString(16);
  return s;
};
/** 손으로 쓴 듯한 서명 그림 (data URL, 인쇄 화면은 data:image/ 만 그린다) */
const signature = (seed: string) => {
  let d = `M 18 ${60 + rint(seed + 'y0', -10, 10)}`;
  let x = 18;
  for (let i = 0; i < 9; i++) {
    x += rint(`${seed}x${i}`, 16, 30);
    const y = 60 + rint(`${seed}y${i}`, -32, 28);
    const cx = x - rint(`${seed}c${i}`, 6, 18);
    const cy = 60 + rint(`${seed}d${i}`, -40, 40);
    d += ` Q ${cx} ${cy} ${x} ${y}`;
  }
  d += ` M ${30 + rint(seed + 'u', 0, 40)} ${88} L ${x - rint(seed + 'v', 0, 30)} ${84}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="120" viewBox="0 0 320 120"><path d="${d}" fill="none" stroke="#1a1a2e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};
const digits = (p: string) => p.replace(/\D/g, '');
const ownerBirth = (s: DemoStore) => `19${rint(s.id + 'by', 68, 92)}.${String(rint(s.id + 'bm', 1, 12)).padStart(2, '0')}.${String(rint(s.id + 'bd', 1, 28)).padStart(2, '0')}`;
const person = (id: string) => HQ_PEOPLE.find((p) => p.id === id) ?? ME_HQ;

// ═════════════════════════════════════════════════════════
// 매장 점검 (inspections)
// ═════════════════════════════════════════════════════════
type SvCat = 'Q' | 'S' | 'C' | 'B';
interface TplGroup {
  cat: SvCat;
  name: string;
  items: { key: string; label: string }[];
}
type CatScore = Record<SvCat, number | null>;
interface SvAction {
  id: string;
  inspectionId: string;
  storeId: string;
  itemKey: string;
  text: string;
  dueAt: string;
  doneAt: string | null;
  overdue: boolean;
  storeName?: string;
}
interface Inspection {
  id: string;
  storeId: string;
  visitedAt: string;
  inspector: string | null;
  score: number | null;
  cat: CatScore;
  scores: Record<string, number>;
  memos: Record<string, string>;
  summary: string | null;
  sharedAt: string | null;
  createdAt: string;
  actions: SvAction[];
  photos: { id: string; itemKey: string }[];
}
interface Overview {
  kpi: { thisMonth: number; openActions: number; overdueActions: number; dueStores: number; avgScore: number | null };
  stores: {
    storeId: string;
    name: string;
    type: string;
    last: { id: string; visitedAt: string; daysAgo: number; score: number | null; cat: CatScore } | null;
    trend: (number | null)[];
    recent: { id: string; visitedAt: string }[];
    openActions: number;
    due: boolean;
  }[];
  actions: SvAction[];
}

const SV_RAW: [SvCat, string, [string, string][]][] = [
  ['Q', '맛 · 품질', [['q1', '쭈꾸미 해동 · 손질 상태'], ['q2', '양념 레시피 계량 준수'], ['q3', '1인분 정량 (쭈꾸미 · 사리)'], ['q4', '철판 조리 · 불 세기 안내'], ['q5', '깍두기볶음밥 마무리 품질'], ['q6', '반찬 · 깍두기 신선도']]],
  ['S', '서비스', [['s1', '인사 · 첫 응대'], ['s2', '주문 후 조리 시작까지 시간'], ['s3', '철판 조리 도움 · 메뉴 설명'], ['s4', '리뷰 이벤트 · 재방문 안내'], ['s5', '계산 · 포장 응대']]],
  ['C', '청결 · 위생', [['c1', '홀 테이블 · 의자'], ['c2', '철판 · 후드 · 덕트'], ['c3', '주방 바닥 · 배수구'], ['c4', '냉장 · 냉동 온도 · 유통기한 라벨'], ['c5', '화장실'], ['c6', '직원 복장 · 위생모 · 보건증']]],
  ['B', '브랜드 · 운영', [['b1', '간판 · 외관 조명'], ['b2', '메뉴판 · POP 최신'], ['b3', '본사 필수 재료 사용 (외부 구입 없음)'], ['b4', '네이버 · 배달앱 정보 최신'], ['b5', '소화기 · 안전 설비']]],
];
const SV_TPL: TplGroup[] = SV_RAW.map(([cat, name, it]) => ({ cat, name, items: it.map(([key, label]) => ({ key, label })) }));
const SV_ITEMS = SV_TPL.flatMap((g) => g.items.map((i) => ({ ...i, cat: g.cat })));
const svLabel = (k: string) => SV_ITEMS.find((i) => i.key === k)?.label ?? k;

const SV_MEMO: Record<string, string[]> = {
  q1: ['해동 시간 지키지 않고 흐르는 물에 급해동', '손질 후 실온 방치 40분 이상'],
  q2: ['양념 계량컵 대신 국자로 눈대중 계량', '양념 숙성 라벨 날짜 누락'],
  q3: ['1인분 쭈꾸미 중량 180g (기준 200g)', '우동사리 기준보다 적게 나감'],
  q4: ['철판 예열 안내 없이 바로 조리 시작', '센 불 유지 시간 안내 누락'],
  q5: ['볶음밥 김가루 · 참기름 마무리 빠짐', '볶음밥 눌음 정도 손님 안내 없음'],
  q6: ['깍두기 담금 날짜 라벨 없음', '반찬 리필 용기 뚜껑 없이 보관'],
  s1: ['입장 후 인사까지 1분 넘게 걸림', '피크 시간 대기 안내 없음'],
  s2: ['주문 후 철판 올리기까지 12분', '포장 주문 우선 처리로 홀 지연'],
  s3: ['처음 온 손님에게 조리 순서 설명 없음'],
  s4: ['리뷰 이벤트 POP 없음 · 안내 누락', '재방문 쿠폰 안내 안 함'],
  s5: ['포장 소스 누락 1건 확인', '영수증 요청 응대 늦음'],
  c1: ['테이블 아래 껌 · 이물질', '의자 커버 찢어짐 3개'],
  c2: ['후드 필터 기름때 심함 (청소 주기 초과)', '덕트 연결부 기름 맺힘'],
  c3: ['배수구 망 막힘 · 냄새', '주방 바닥 미끄럼 매트 오염'],
  c4: ['냉장고 7℃ (기준 5℃ 이하)', '개봉 소스 유통기한 라벨 없음'],
  c5: ['화장실 휴지통 넘침 · 점검표 미기록', '핸드타월 비치 안 됨'],
  c6: ['직원 1명 보건증 만료', '위생모 미착용 주방 직원'],
  b1: ['간판 LED 일부 꺼짐', '외관 조명 타이머 고장'],
  b2: ['지난 시즌 POP 그대로 부착', '메뉴판 가격 스티커 덧붙임'],
  b3: ['외부 구입 콩나물 사용 확인', '비지정 양념 보관 확인'],
  b4: ['네이버 영업시간 브레이크타임 미반영', '배달앱 메뉴 사진 예전 것'],
  b5: ['소화기 압력 게이지 확인 필요', '비상구 앞 박스 적재'],
};
const SV_SUMMARY_GOOD = [
  '전반적으로 우수. 피크 시간 응대도 안정적이고 위생 상태 양호. 리뷰 이벤트 안내만 꾸준히 이어가면 좋겠음.',
  '맛 · 정량 기준 잘 지킴. 주방 정리정돈 모범 사례로 다른 매장 공유 예정.',
  '지난 점검 지적 사항 모두 개선 확인. 직원 교육이 잘 되어 있음.',
];
const SV_SUMMARY_MID = [
  '맛은 기준 수준이나 피크 시간 응대 지연. 홀 인력 배치 조정 권장. 후드 청소 주기 다시 안내함.',
  '레시피 계량은 잘 지키나 위생 라벨 관리가 느슨함. 다음 방문 때 라벨 위주로 재확인 예정.',
  '신규 직원 2명 교육 필요. 본사 조리 영상 다시 공유함. 외관 · POP 정비 요청.',
];
const SV_SUMMARY_BAD = [
  '위생 · 정량 모두 기준 미달. 점주와 면담 진행, 2주 안에 재방문 점검 예정. 개선 요청 사항 사진과 함께 전달.',
  '냉장 온도 · 보건증 등 법적 위생 항목 미흡. 구청 점검 전에 반드시 개선 필요. 재방문 일정 협의함.',
];

/** 매장별 가장 최근 방문이 며칠 전인지 (45일 넘는 매장 몇 곳 포함) */
const SV_LAST_AGO = [3, 8, 12, 15, 20, 27, 33, 48, 52, 6, 41, 9, 63, 24, 17];
/** 매장별 기본 품질 (좋음 비율) */
const svQuality = (s: DemoStore) => (s.status === 'CHECK' ? 0.42 : 0.55 + rand(s.id + 'svq') * 0.38);

const pct = (v: number[]) => (v.length ? Math.round((v.reduce((a, b) => a + b, 0) / (v.length * 2)) * 100) : null);
const catScore = (scores: Record<string, number>): CatScore => {
  const c = (cat: SvCat) => pct(SV_ITEMS.filter((i) => i.cat === cat && scores[i.key] != null).map((i) => scores[i.key]));
  return { Q: c('Q'), S: c('S'), C: c('C'), B: c('B') };
};

function buildInspection(
  id: string,
  s: DemoStore,
  visitedAt: string,
  scores: Record<string, number>,
  memos: Record<string, string>,
  opt: { inspector: string; summary: string; shared: boolean; latest: boolean },
): Inspection {
  const today = TODAY();
  const bad = Object.keys(scores).filter((k) => scores[k] === 0);
  const actions: SvAction[] = bad.map((k) => {
    const dueAt = addDays(visitedAt, 7);
    const done = !opt.latest || rand(id + k + 'done') < (off(visitedAt) < -14 ? 0.6 : 0.25);
    const doneAt = done ? isoAt(addDays(visitedAt, rint(id + k + 'dd', 2, 9)), 15, rint(id + k + 'dm', 0, 59)) : null;
    return {
      id: `sva-${id}-${k}`,
      inspectionId: id,
      storeId: s.id,
      itemKey: k,
      text: memos[k] ? `${svLabel(k)}: ${memos[k]}` : `${svLabel(k)} 개선`,
      dueAt,
      doneAt: doneAt && doneAt > new Date().toISOString() ? null : doneAt,
      overdue: !doneAt && dueAt < today,
      storeName: s.name,
    };
  });
  const photoKeys = [...bad, ...Object.keys(scores).filter((k) => scores[k] === 1).slice(0, 2)];
  return {
    id,
    storeId: s.id,
    visitedAt,
    inspector: opt.inspector,
    score: pct(Object.values(scores)),
    cat: catScore(scores),
    scores,
    memos,
    summary: opt.summary,
    sharedAt: opt.shared ? isoAt(addDays(visitedAt, 1), 9, rint(id + 'sh', 0, 59)) : null,
    createdAt: isoAt(visitedAt, 16, rint(id + 'ct', 0, 59)),
    actions,
    photos: photoKeys.map((k, i) => ({ id: `svp-${id}-${k}-${i}`, itemKey: k })),
  };
}

let _insp: Inspection[] | null = null;
function inspections(): Inspection[] {
  if (_insp) return _insp;
  const out: Inspection[] = [];
  OPEN_STORES.forEach((s, si) => {
    const n = 3 + (si % 3);
    let d = ymd(-SV_LAST_AGO[si % SV_LAST_AGO.length]);
    const q0 = svQuality(s);
    for (let j = 0; j < n; j++) {
      const id = `sv-${s.id.slice(3)}-${j + 1}`;
      // 오래된 점검일수록 조금 낮게 → 점수 흐름이 오르는 매장 · 내리는 매장이 섞이게
      const trendUp = rand(s.id + 'tr') < 0.6;
      const q = Math.max(0.25, Math.min(0.96, q0 + (trendUp ? -1 : 1) * j * 0.05));
      const scores: Record<string, number> = {};
      const memos: Record<string, string> = {};
      for (const it of SV_ITEMS) {
        const r = rand(id + it.key);
        if (r < 0.05) continue; // 해당 없음
        const r2 = rand(id + it.key + 'v');
        const v = r2 < q ? 2 : r2 < q + (1 - q) * 0.62 ? 1 : 0;
        scores[it.key] = v;
        if (v === 0) memos[it.key] = pick(id + it.key + 'm', SV_MEMO[it.key] ?? ['기준 미달']);
      }
      const sc = pct(Object.values(scores)) ?? 0;
      const summary = pick(id + 'sum', sc >= 85 ? SV_SUMMARY_GOOD : sc >= 70 ? SV_SUMMARY_MID : SV_SUMMARY_BAD);
      out.push(
        buildInspection(id, s, d, scores, memos, {
          inspector: j % 4 === 3 ? '이수민 운영팀장' : '박준호 슈퍼바이저',
          summary,
          shared: j > 0 || rand(id + 'shr') < 0.55,
          latest: j === 0,
        }),
      );
      d = addDays(d, -rint(id + 'gap', 26, 42));
    }
  });
  _insp = out;
  return out;
}
const inspById = (id: string) => inspections().find((x) => x.id === id) ?? inspections()[0];

function overview(): Overview {
  const all = inspections();
  const today = TODAY();
  const svStores = BRAND_STORES.filter((s) => s.status !== 'CLOSED');
  const stores = svStores.map((s) => {
    const list = all.filter((x) => x.storeId === s.id).sort((a, b) => (a.visitedAt < b.visitedAt ? 1 : -1));
    const last = list[0];
    const openActions = list.flatMap((x) => x.actions).filter((a) => !a.doneAt).length;
    const daysAgo = last ? -off(last.visitedAt) : 0;
    return {
      storeId: s.id,
      name: s.name,
      type: s.type,
      last: last ? { id: last.id, visitedAt: last.visitedAt, daysAgo, score: last.score, cat: last.cat } : null,
      trend: list
        .slice(0, 5)
        .reverse()
        .map((x) => x.score),
      recent: list.slice(0, 4).map((x) => ({ id: x.id, visitedAt: x.visitedAt })),
      openActions,
      due: s.status !== 'PREPARING' && (!last || daysAgo > 45),
    };
  });
  const actions = all
    .flatMap((x) => x.actions)
    .filter((a) => !a.doneAt)
    .sort((a, b) => (a.dueAt < b.dueAt ? -1 : 1));
  const lastScores = stores.map((s) => s.last?.score).filter((x): x is number => x != null);
  return {
    kpi: {
      thisMonth: all.filter((x) => x.visitedAt.startsWith(ym())).length,
      openActions: actions.length,
      overdueActions: actions.filter((a) => a.dueAt < today).length,
      dueStores: stores.filter((s) => s.due).length,
      avgScore: lastScores.length ? Math.round(lastScores.reduce((a, b) => a + b, 0) / lastScores.length) : null,
    },
    stores,
    actions,
  };
}

/** 저장 요청(점검표) → 점검 기록 */
function inspFromBody(ctx: Ctx, id: string): Inspection {
  const b = (ctx.body ?? {}) as { storeId?: string; visitedAt?: string; inspector?: string; scores?: Record<string, number>; memos?: Record<string, string>; summary?: string };
  const s = storeById(b.storeId);
  const scores = b.scores ?? {};
  const memos = b.memos ?? {};
  return buildInspection(id, s, b.visitedAt ?? TODAY(), scores, memos, {
    inspector: b.inspector ?? '박준호 슈퍼바이저',
    summary: b.summary || '점검 완료. 미흡 항목은 사진과 함께 개선 요청으로 남김.',
    shared: false,
    latest: true,
  });
}

const inspectionRoutes: Route[] = [
  get('inspections/overview', () => overview()),
  get('inspections/template', () => SV_TPL),
  get('inspections/photos/:id', (ctx) => {
    const id = ctx.params.id;
    const key = id.split('-').slice(-2, -1)[0] ?? 'c1';
    return { id, data: img(id, `점검 사진 · ${svLabel(key)}`, 1100, 825) };
  }),
  patch('inspections/actions/:id', (ctx) => ({ ok: true, id: ctx.params.id, doneAt: new Date().toISOString() })),
  get('inspections/:id', (ctx) => inspById(ctx.params.id)),
  post('inspections', (ctx) => inspFromBody(ctx, `sv-new-${Date.now().toString(36)}`)),
  patch('inspections/:id', (ctx) => inspFromBody(ctx, ctx.params.id)),
  del('inspections/:id', () => ({ ok: true })),
  post('inspections/:id/photos', (ctx) => ({ id: `svp-${ctx.params.id}-${Date.now().toString(36)}`, itemKey: (ctx.body as { itemKey?: string })?.itemKey ?? 'c1' })),
  post('inspections/:id/share', () => ({ noticeId: 'n-04' })),
];

// ═════════════════════════════════════════════════════════
// 점주 소통 (notices · owner-requests)
// ═════════════════════════════════════════════════════════
type NType = 'GENERAL' | 'NEGOTIATION' | 'CONSENT';
type CKind = 'ACCOUNT' | 'AD' | 'PROMO' | 'ETC';
interface PromoMeta {
  event?: string;
  from?: string;
  to?: string;
  rate?: string;
  limit?: string;
  cost?: string;
}
interface NoticeRow {
  id: string;
  type: NType;
  title: string;
  body: string;
  allStores: boolean;
  startsAt: string | null;
  endsAt: string | null;
  status: 'active' | 'closed' | 'void';
  consentKind: CKind | null;
  meta: PromoMeta | null;
  meeting: string | null;
  result: string | null;
  createdAt: string;
  targetCount: number;
  responded: number;
  opinions: number;
  agreed: number;
  disagreed: number;
  consent: { need: number | null; pct: number; ok: boolean | null; short: number; franchise: number; agreed: number } | null;
}
interface StoreAck {
  id: string;
  name: string;
  type: string;
  target: boolean;
  readAt: string | null;
  opinion: string | null;
  opinionAt: string | null;
  agreedAt: string | null;
  disagreedAt: string | null;
  disagreeReason: string | null;
  signerName: string | null;
  signerBirth: string | null;
  signerPhone: string | null;
  signature: string | null;
}
type NoticeDetail = Omit<NoticeRow, 'targetCount' | 'responded' | 'opinions' | 'agreed' | 'disagreed'> & {
  resultAt: string | null;
  storeIds: string[];
  stores: StoreAck[];
};
interface OwnerReq {
  id: string;
  storeName: string;
  userName: string;
  kind: string;
  body: string;
  status: 'open' | 'doing' | 'done';
  answer: string | null;
  answeredAt: string | null;
  createdAt: string;
}

interface NoticeSpec {
  id: string;
  type: NType;
  title: string;
  body: string;
  ago: number;
  status: NoticeRow['status'];
  storeIds?: string[];
  consentKind?: CKind;
  meta?: PromoMeta;
  startsIn?: number;
  endsIn?: number;
  meeting?: string;
  result?: string;
  resultAgo?: number;
  /** 확인 · 동의 비율 */
  rate: number;
}

const ACCOUNT_BODY = `안성깍두기 본사는 매장 운영 지원을 위해 아래와 같이 매장 계정 사용에 대한 동의를 요청드립니다.

1. 사용하는 계정
- 매장 POS(키움 · 오케이포스), 배달앱, 네이버 플레이스 등 본사가 안내한 매장 계정

2. 사용 목적
- 매출 · 메뉴 판매 기록 조회와 집계
- 리뷰 확인과 (승인된) 답글 등록
- 위 목적 외에는 사용하지 않습니다. 결제 · 정산 계좌 변경, 메뉴 · 가격 변경은 하지 않습니다.

3. 보관과 보호
- 계정 정보는 본사 서버에 암호화해서 보관하고, 담당자도 원문을 볼 수 없습니다.
- 자동 조회는 본사 서버에서만 실행되고, 접속 기록을 남깁니다.

4. 기간과 철회
- 가맹계약 기간 동안 사용하며, 언제든 점주 앱 요청 탭에서 "동의 철회"로 철회할 수 있습니다.
- 철회하면 보관 중인 계정 정보를 지체 없이 지웁니다.`;

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const promoText = (kind: 'AD' | 'PROMO', m: PromoMeta, desc: string) =>
  `${kind === 'AD' ? '광고' : '판촉행사'} 실시에 대한 동의를 요청드립니다.

1. 행사 이름: ${m.event}
2. 실시 기간: ${md(m.from!)} ~ ${md(m.to!)}
3. 점주 분담 비율: ${m.rate}%
4. 점주 분담 한도: 매장당 ${Number(m.limit).toLocaleString('ko-KR')}원
5. 예상 총비용: ${Number(m.cost).toLocaleString('ko-KR')}원

행사 내용:
${desc}`;

function noticeSpecs(): NoticeSpec[] {
  const promoMeta: PromoMeta = { event: '신년 쭈꾸미삼겹 2인 주문 시 깍두기볶음밥 무료', from: ymd(7), to: ymd(37), rate: '50', limit: '300000', cost: '5400000' };
  const adMeta: PromoMeta = { event: '2027 상반기 네이버 플레이스 광고 (지역 검색 상단)', from: ymd(-1), to: ymd(180), rate: '40', limit: '600000', cost: '9600000' };
  return [
    {
      id: 'n-01',
      type: 'GENERAL',
      title: '연말 영업시간 · 휴무 안내 (12/24 ~ 1/1)',
      body: '점주님들 한 해 고생 많으셨습니다.\n\n1. 12/24(목) · 12/31(목)은 본사 물류가 오후 1시에 마감합니다. 발주는 전날까지 넣어 주세요.\n2. 1/1(금)은 물류 휴무입니다. 12/30 발주분이 12/31에 함께 배송됩니다.\n3. 매장 휴무를 정하셨으면 점주 앱 › 매장 정보에서 휴무일을 꼭 바꿔 주세요. 네이버 플레이스에도 같이 반영됩니다.\n\n새해 복 많이 받으세요.',
      ago: 1,
      status: 'active',
      rate: 0.55,
    },
    {
      id: 'n-02',
      type: 'CONSENT',
      consentKind: 'PROMO',
      title: '신년 판촉행사 (볶음밥 무료) 동의서',
      body: promoText('PROMO', promoMeta, '- 기간 중 쭈꾸미삼겹 · 우삼겹 2인 이상 주문 시 깍두기볶음밥 1인분 무료\n- 볶음밥 재료(깍두기 다짐 · 김가루)는 본사가 50% 부담해 공급가에서 차감\n- POP · 배달앱 배너는 본사가 제작해 배송'),
      ago: 3,
      status: 'active',
      meta: promoMeta,
      endsIn: 2,
      rate: 0.5,
    },
    {
      id: 'n-03',
      type: 'NEGOTIATION',
      title: '필수품목 거래조건 변경 협의 안내 (쭈꾸미 원팩 양념 1kg)',
      body: `1. 변경 내용\n- 품목: 쭈꾸미 원팩 (양념) 1kg\n- 현재 공급가: 21,500원 → 변경 공급가: 22,800원 (적용 예정일: ${md(ymd(20))})\n\n2. 변경 사유와 근거\n- 베트남산 쭈꾸미 수입 단가 11월 기준 전년 대비 8.4% 상승 (수입 신고 단가 자료 첨부)\n- 양념 원재료(고춧가루) 매입가 12% 상승\n\n3. 협의 방법과 기간\n- 기간: ${md(ymd(-5))} ~ ${md(ymd(9))}\n- 방법: 점주 앱 공지 탭에 의견 남기기 또는 본사 방문 · 전화 협의\n\n의견을 주시면 본사 입장과 판단 근거를 정리해 결과를 다시 알려 드리겠습니다. 결과 통지 전에는 변경을 적용하지 않습니다.`,
      ago: 5,
      status: 'active',
      startsIn: -5,
      endsIn: 9,
      meeting: `${md(ymd(-2))} 14:00 본사 회의실 · 대면+화상\n참석: 본사 안지훈 대표, 정우진 물류 담당 / 점주 평택고덕점 · 동탄호수점 · 천안불당점\n- 인상 폭이 크다는 의견 다수, 단계 적용 요청\n- 1kg 대신 800g 소포장 병행 제안`,
      rate: 0.78,
    },
    {
      id: 'n-04',
      type: 'GENERAL',
      title: '[점검 결과] 대전둔산점 매장 점검 결과와 개선 요청',
      body: '지난 방문 점검 결과를 보내 드립니다.\n\n점검 점수: 58점 (Q 55 · S 64 · C 48 · B 70)\n\n개선 요청 (기한 7일)\n- 냉장 · 냉동 온도: 냉장고 7℃ (기준 5℃ 이하)\n- 직원 복장 · 보건증: 직원 1명 보건증 만료\n- 철판 · 후드 · 덕트: 후드 필터 기름때 심함\n\n개선 후 점주 앱 요청 탭에 사진을 올려 주세요. 2주 안에 다시 방문하겠습니다.',
      ago: 8,
      status: 'active',
      storeIds: ['st-12'],
      rate: 1,
    },
    {
      id: 'n-05',
      type: 'CONSENT',
      consentKind: 'ACCOUNT',
      title: '매장 계정 사용 동의서',
      body: ACCOUNT_BODY,
      ago: 12,
      status: 'active',
      endsIn: 3,
      rate: 0.8,
    },
    {
      id: 'n-06',
      type: 'CONSENT',
      consentKind: 'AD',
      title: '2027 상반기 네이버 플레이스 광고 동의서',
      body: promoText('AD', adMeta, '- 매장 반경 3km 지역 검색 시 플레이스 상단 노출\n- 매달 클릭 · 전화 · 길찾기 리포트를 점주 앱으로 공유\n- 본사 60%, 점주 40% 분담 (매장당 월 10만 원 한도)'),
      ago: 16,
      status: 'closed',
      meta: adMeta,
      endsIn: -6,
      rate: 0.86,
    },
    {
      id: 'n-07',
      type: 'GENERAL',
      title: '겨울 신메뉴 쭈꾸미왕새우 출시 · POP 교체 안내',
      body: '겨울 시즌 메뉴 "쭈꾸미왕새우(18,000원)"를 출시합니다.\n\n- 판매 시작: 다음 주 월요일부터\n- 왕새우는 기존 새우(21/25) 대신 16/20 사이즈로 별도 발주해 주세요 (발주 포털에 품목 추가됨)\n- 메뉴판 스티커 · 테이블 POP · 배달앱 사진은 이번 주 배송분에 함께 넣었습니다\n- 조리 영상은 점주 앱 › 자료실에 올려 두었습니다',
      ago: 20,
      status: 'active',
      rate: 0.93,
    },
    {
      id: 'n-08',
      type: 'NEGOTIATION',
      title: '필수품목 거래조건 변경 협의 (삼겹 슬라이스 2kg)',
      body: `1. 변경 내용\n- 품목: 삼겹 슬라이스 2kg\n- 현재 공급가: 26,500원 → 변경 공급가: 28,000원 (적용 예정일: ${md(ymd(-10))})\n\n2. 변경 사유와 근거\n- 국내산 돈육 도매가(축평원 지육 가격) 3개월 평균 9% 상승\n\n3. 협의 방법과 기간\n- 기간: ${md(ymd(-33))} ~ ${md(ymd(-19))}\n- 방법: 점주 앱 공지 탭에 의견 남기기 또는 본사 방문 · 전화 협의`,
      ago: 33,
      status: 'closed',
      startsIn: -33,
      endsIn: -19,
      meeting: `${md(ymd(-22))} 15:00 본사 회의실 · 대면\n참석: 본사 안지훈 대표, 이수민 운영팀장, 정우진 물류 담당 / 점주 6명 (공도 · 평택고덕 · 동탄호수 · 수원인계 · 세종나성 · 분당정자)\n- 인상 자체는 수긍, 적용 시점을 한 달 늦춰 달라는 의견\n- 품질(지방 비율) 기준을 명확히 해 달라는 의견`,
      result: '1. 공급가: 26,500원 → 28,000원 (요청하신 대로 적용 시점을 2주 늦춤)\n2. 지방 비율 기준: 삼겹 지방 30% 이하 규격을 납품 업체와 계약서에 명시\n3. 판단 근거: 지육 가격 상승분(9%) 중 본사가 3.3%p 부담, 점주 공급가 인상은 5.7%\n4. 다음 조정 검토: 3개월 뒤 시세 하락 시 즉시 인하',
      resultAgo: 18,
      rate: 1,
    },
    {
      id: 'n-09',
      type: 'GENERAL',
      title: '[협의 결과] 삼겹 슬라이스 2kg 공급가 조정 결과',
      body: '1. 공급가: 26,500원 → 28,000원 (요청하신 대로 적용 시점을 2주 늦춤)\n2. 지방 비율 기준: 삼겹 지방 30% 이하 규격을 납품 업체와 계약서에 명시\n3. 판단 근거: 지육 가격 상승분(9%) 중 본사가 3.3%p 부담, 점주 공급가 인상은 5.7%\n4. 다음 조정 검토: 3개월 뒤 시세 하락 시 즉시 인하',
      ago: 18,
      status: 'active',
      rate: 0.95,
    },
    {
      id: 'n-10',
      type: 'CONSENT',
      consentKind: 'ETC',
      title: '배달앱 통합 메뉴판 사용 동의',
      body: '본사가 만든 배달앱 통합 메뉴판(사진 · 설명 · 옵션)을 각 매장 배달앱에 일괄 적용하는 데 동의를 요청드립니다.\n\n- 적용 앱: 배달의민족 · 쿠팡이츠 · 요기요\n- 가격은 매장이 정한 가격을 그대로 둡니다\n- 동의하지 않은 매장은 지금 메뉴판을 그대로 씁니다',
      ago: 25,
      status: 'active',
      endsIn: -4,
      rate: 0.7,
    },
    {
      id: 'n-11',
      type: 'CONSENT',
      consentKind: 'ACCOUNT',
      title: '매장 계정 사용 동의서 (구버전)',
      body: ACCOUNT_BODY.replace('결제 · 정산 계좌 변경, 메뉴 · 가격 변경은 하지 않습니다.', '정산 관련 조회를 포함합니다.'),
      ago: 40,
      status: 'void',
      endsIn: -30,
      rate: 0.3,
    },
    {
      id: 'n-12',
      type: 'GENERAL',
      title: '구청 합동 위생 점검 대비 체크리스트',
      body: '다음 달 경기 남부 구청 합동 위생 점검이 예정되어 있습니다.\n\n꼭 확인할 것\n- 직원 전원 보건증 유효기간\n- 냉장 5℃ 이하 · 냉동 -18℃ 이하, 온도 기록지\n- 개봉 식재료 유통기한 라벨\n- 후드 · 덕트 청소 기록\n\n체크리스트 출력본은 이번 주 물류에 같이 넣었습니다.',
      ago: 48,
      status: 'closed',
      rate: 1,
    },
    {
      id: 'n-13',
      type: 'GENERAL',
      title: '제때 발주 마감 시각 변경 (15:00 → 14:30)',
      body: '물류 출고 시각이 당겨져 다음 달 1일부터 발주 마감을 14:30으로 바꿉니다.\n마감 1시간 전에 아직 발주 안 한 매장에는 점주 앱 알림이 갑니다.',
      ago: 60,
      status: 'active',
      storeIds: ['st-03', 'st-04', 'st-05', 'st-06', 'st-07', 'st-08', 'st-09', 'st-10'],
      rate: 1,
    },
  ];
}

const OPINIONS = [
  '인상 폭이 너무 큽니다. 두 번에 나눠 적용해 주셨으면 합니다.',
  '원가 자료는 확인했습니다. 대신 소포장(800g)도 같이 공급해 주세요.',
  '주말 매출이 줄어든 상황이라 적용 시점을 한 달만 늦춰 주세요.',
  '동의합니다. 품질 기준만 지금처럼 유지해 주세요.',
  '경쟁 브랜드보다 공급가가 높아지는 것 같아 걱정입니다. 판촉 지원을 같이 검토해 주세요.',
  '지방 비율이 들쭉날쭉한 날이 있어 규격을 명확히 해 주시면 좋겠습니다.',
];
const DISAGREE = ['분담 비율이 부담됩니다.', '우리 상권에는 효과가 적을 것 같습니다.', '배달 위주 매장이라 해당 없다고 봅니다.', '계약 만료 전이라 이번에는 빠지겠습니다.'];

const NOTICE_STORES = () => BRAND_STORES.filter((s) => s.status !== 'CLOSED');

function noticeDetail(n: NoticeSpec): NoticeDetail {
  const targetIds = n.storeIds ?? OPEN_STORES.map((s) => s.id);
  const created = iso(-n.ago, 10, 20 + (n.ago % 30));
  const stores: StoreAck[] = NOTICE_STORES().map((s) => {
    const target = targetIds.includes(s.id);
    const seed = n.id + s.id;
    const base: StoreAck = {
      id: s.id,
      name: s.name,
      type: s.type,
      target,
      readAt: null,
      opinion: null,
      opinionAt: null,
      agreedAt: null,
      disagreedAt: null,
      disagreeReason: null,
      signerName: null,
      signerBirth: null,
      signerPhone: null,
      signature: null,
    };
    if (!target) return base;
    const yes = rand(seed) < n.rate;
    const at = (h: number) => {
      const day = Math.min(n.ago, rint(seed + 'dd', 0, Math.max(0, Math.min(n.ago, 6))));
      return iso(-n.ago + day, h, rint(seed + 'mm', 0, 59));
    };
    if (n.type === 'CONSENT') {
      base.readAt = yes || rand(seed + 'r') < 0.5 ? at(rint(seed + 'h', 9, 21)) : null;
      if (yes) {
        base.agreedAt = at(rint(seed + 'h2', 10, 22));
        base.signerName = s.ownerName;
        base.signerBirth = ownerBirth(s);
        base.signerPhone = digits(s.ownerPhone);
        base.signature = signature(seed);
      } else if (rand(seed + 'no') < 0.45) {
        base.disagreedAt = at(rint(seed + 'h3', 10, 22));
        base.disagreeReason = pick(seed + 'why', DISAGREE);
      }
    } else if (yes) {
      base.readAt = at(rint(seed + 'h', 8, 22));
      if (n.type === 'NEGOTIATION' && rand(seed + 'op') < 0.6) {
        base.opinion = pick(seed + 'opt', OPINIONS);
        base.opinionAt = at(rint(seed + 'h4', 11, 23));
      }
    }
    return base;
  });
  const t = stores.filter((s) => s.target);
  const fr = t.filter((s) => s.type === 'FRANCHISE');
  const frAgreed = fr.filter((s) => s.agreedAt).length;
  const need = n.consentKind === 'AD' ? 0.5 : n.consentKind === 'PROMO' ? 0.7 : null;
  const p = fr.length ? frAgreed / fr.length : 0;
  return {
    id: n.id,
    type: n.type,
    title: n.title,
    body: n.body,
    allStores: !n.storeIds,
    startsAt: ymd(n.startsIn ?? -n.ago),
    endsAt: n.endsIn != null ? ymd(n.endsIn) : null,
    status: n.status,
    consentKind: n.consentKind ?? null,
    meta: n.meta ?? {},
    meeting: n.meeting ?? null,
    result: n.result ?? null,
    createdAt: created,
    consent:
      n.type === 'CONSENT'
        ? {
            need,
            pct: Math.round(p * 1000) / 1000,
            ok: need == null ? null : p >= need,
            short: need == null ? 0 : Math.max(0, Math.ceil(need * fr.length) - frAgreed),
            franchise: fr.length,
            agreed: frAgreed,
          }
        : null,
    resultAt: n.resultAgo != null ? iso(-n.resultAgo, 17, 40) : null,
    storeIds: n.storeIds ?? [],
    stores,
  };
}

function noticeRow(n: NoticeSpec): NoticeRow {
  const d = noticeDetail(n);
  const t = d.stores.filter((s) => s.target);
  const { resultAt: _r, storeIds: _s, stores: _st, ...rest } = d;
  return {
    ...rest,
    targetCount: t.length,
    responded: t.filter((s) => s.readAt || s.agreedAt || s.disagreedAt).length,
    opinions: t.filter((s) => s.opinion).length,
    agreed: t.filter((s) => s.agreedAt).length,
    disagreed: t.filter((s) => s.disagreedAt).length,
  };
}

const OWNER_REQS: [string, string, OwnerReq['status'], number, string, string | null][] = [
  ['st-03', '계정', 'open', 0, '배민 사장님 계정 비밀번호를 바꿨습니다. 연동 화면에 새 비밀번호 넣어 주실 수 있을까요?', null],
  ['st-05', '시설 · 수리', 'open', 0, '철판 테이블 3번 가스 불이 약하게 나옵니다. 협력 업체 점검 요청드립니다.', null],
  ['st-12', '점검 개선', 'open', 1, '지적받은 냉장고 온도 맞췄고 후드 필터 교체했습니다. 사진 올립니다. 재점검 일정 알려 주세요.', null],
  ['st-08', '발주', 'doing', 1, '이번 주 금요일 쭈꾸미 원팩 20팩 추가 가능할까요? 단체 예약이 들어왔습니다.', '물류팀 확인 중입니다. 오늘 오후 4시 전까지 가능 여부 알려 드릴게요.'],
  ['st-11', '홍보 · 마케팅', 'doing', 2, '매장 앞 배너 거치대가 바람에 부서졌습니다. 새 배너 받을 수 있을까요?', '디자인팀에 요청했습니다. 다음 물류 배송 때 같이 보내 드릴게요.'],
  ['st-06', '메뉴 · 레시피', 'open', 2, '쭈꾸미왕새우 조리 시간이 기존 메뉴보다 오래 걸려서 피크 때 밀립니다. 조리 팁 있을까요?', null],
  ['st-09', '정산', 'done', 4, '11월 로열티 청구서 금액이 POS 매출과 조금 다릅니다. 확인 부탁드립니다.', '확인해 보니 11/30 매출이 다음 날 새벽에 집계되어 빠졌었습니다. 차액 32,400원은 다음 달 청구에서 빼겠습니다.'],
  ['st-04', '계정', 'done', 5, '직원용 점주 앱 계정을 하나 더 만들 수 있나요? 매니저가 발주를 대신 넣습니다.', '매니저 계정을 만들어 문자로 보내 드렸습니다. 발주 · 공지 확인만 할 수 있어요.'],
  ['st-10', '시설 · 수리', 'done', 7, '덕트 소음이 심해 이웃 민원이 들어왔습니다.', '협력 업체가 방문해 방진 고무를 교체했습니다. 이후에도 소리가 나면 다시 알려 주세요.'],
  ['st-13', '기타', 'doing', 3, '설 연휴 영업 여부를 본사에서 정해 주시는지, 매장 자율인지 궁금합니다.', '매장 자율입니다. 다음 주에 연휴 물류 일정 공지를 따로 드릴게요.'],
  ['st-14', '발주', 'open', 0, '콩나물 품질이 지난주부터 좋지 않습니다. 업체 확인 부탁드립니다.', null],
  ['st-07', '홍보 · 마케팅', 'done', 10, '인스타 매장 계정 운영을 본사에서 도와주실 수 있나요?', '본사 계정에 매장 게시물도 같이 올릴 수 있게 연결했습니다. 점주 앱 › 계정 연동에서 확인해 주세요.'],
  ['st-15', '메뉴 · 레시피', 'done', 13, '볶음밥 김가루 대신 날치알 추가 옵션을 넣어도 될까요?', '옵션은 가능하지만 가격은 1,000원으로 통일해 주세요. 배달앱 옵션은 본사가 넣어 드릴게요.'],
  ['st-02', '기타', 'done', 16, '직영점 연말 회식 장소로 매장 사용해도 될까요?', '영업 끝난 뒤 사용 가능합니다.'],
];
function ownerRequests(): OwnerReq[] {
  return OWNER_REQS.map(([sid, kind, status, a, body, answer], i) => {
    const s = storeById(sid);
    return {
      id: `oreq-${String(i + 1).padStart(2, '0')}`,
      storeName: s.name,
      userName: `${s.ownerName} 점주`,
      kind,
      body,
      status,
      answer,
      answeredAt: answer ? iso(-a + (a > 0 ? 1 : 0), 16, rint(sid + 'aa', 0, 59)) : null,
      createdAt: a === 0 ? ago(rint(sid + kind, 20, 300)) : iso(-a, rint(sid + 'h', 9, 21), rint(sid + 'm', 0, 59)),
    };
  });
}

const noticeById = (id: string) => noticeSpecs().find((n) => n.id === id) ?? noticeSpecs()[0];

const noticeRoutes: Route[] = [
  get('notices', () => noticeSpecs().map(noticeRow)),
  get('notices/:id', (ctx) => noticeDetail(noticeById(ctx.params.id))),
  post('notices', (ctx) => ({ id: `n-new-${Date.now().toString(36)}`, ...(ctx.body ?? {}), status: 'active', createdAt: new Date().toISOString() })),
  patch('notices/:id', (ctx) => ({ ...noticeDetail(noticeById(ctx.params.id)), ...(ctx.body ?? {}), id: ctx.params.id })),
  del('notices/:id', () => ({ ok: true })),
  post('notices/:id/remind', () => ({ ok: true, sent: 4 })),
  post('notices/:id/result', (ctx) => ({ ...noticeDetail(noticeById(ctx.params.id)), ...(ctx.body ?? {}), status: 'closed', resultAt: new Date().toISOString() })),
  get('owner-requests', () => ownerRequests()),
  patch('owner-requests/:id', (ctx) => {
    const r = ownerRequests().find((x) => x.id === ctx.params.id) ?? ownerRequests()[0];
    const b = (ctx.body ?? {}) as { status?: OwnerReq['status']; answer?: string };
    return { ...r, status: b.status ?? r.status, answer: b.answer ?? r.answer, answeredAt: b.answer ? new Date().toISOString() : r.answeredAt };
  }),
];

// ═════════════════════════════════════════════════════════
// 가맹 개설 (leads)
// ═════════════════════════════════════════════════════════
type LeadStage = 'INQUIRY' | 'CONSULTING' | 'SITE_REVIEW' | 'DISCLOSED' | 'CONTRACTED' | 'PREPARING' | 'TRAINING' | 'OPENED' | 'ON_HOLD';
interface LeadMeta {
  stages: { key: LeadStage; label: string }[];
  checklist: string[];
}
interface LeadSummary {
  active: number;
  newThisMonth: number;
  waiting: number;
  opening: number;
  byStage: Partial<Record<LeadStage, number>>;
}
interface Brief {
  id: string;
  name: string;
  region: string | null;
  budget: string | null;
  source: string | null;
  stage: LeadStage;
  stageName: string;
  stageIndex: number;
  next: string;
  coolingOff: { okFrom: string; left: number } | null;
  checklistDone: number | null;
  checklistTotal: number;
  openTarget: string | null;
  createdAt: string;
  updatedAt: string;
}
interface Full extends Brief {
  phone: string | null;
  address: string | null;
  memo: string | null;
  storeId: string | null;
  disclosedAt: string | null;
  disclosedHow: string | null;
  advised: boolean;
  nearbyDoc: boolean;
  contractedAt: string | null;
  checklist: Record<string, boolean>;
  warnings: string[];
  activities: { id: string; kind: 'note' | 'stage'; body: string; at: string }[];
}

const LEAD_META: LeadMeta = {
  stages: [
    { key: 'INQUIRY', label: '문의' },
    { key: 'CONSULTING', label: '상담' },
    { key: 'SITE_REVIEW', label: '상권 검토' },
    { key: 'DISCLOSED', label: '정보공개서 제공' },
    { key: 'CONTRACTED', label: '계약' },
    { key: 'PREPARING', label: '공사 · 준비' },
    { key: 'TRAINING', label: '교육' },
    { key: 'OPENED', label: '오픈' },
    { key: 'ON_HOLD', label: '보류' },
  ],
  checklist: [
    '가맹계약 체결 · 가맹금 예치(또는 보증보험)',
    '점포 임대차 계약',
    '인테리어 · 간판 시공',
    '주방 설비 · 철판 테이블 설치',
    '사업자등록 · 영업신고',
    '위생교육 · 보건증 (직원 포함)',
    '본사 조리 교육 (점주 · 주방)',
    'POS · 카드단말기 · 배달앱 등록',
    '제때 물류 계정 · 초도 발주',
    '네이버 플레이스 · 카카오 채널 등록',
    '오픈 전 시식 · 리허설',
    '오픈 행사 · SNS 홍보',
  ],
};
const stageIdx = (k: LeadStage) => LEAD_META.stages.findIndex((s) => s.key === k);
const CHK_DONE: Partial<Record<LeadStage, number>> = { CONTRACTED: 2, PREPARING: 6, TRAINING: 9, OPENED: 12 };

interface LeadSpec {
  id: string;
  name: string;
  stage: LeadStage;
  ago: number;
  region: string;
  address: string;
  budget: string;
  source: string;
  memo: string;
  storeId?: string;
  disclosedAgo?: number;
  advised?: boolean;
  nearbyDoc?: boolean;
  contractedAgo?: number;
  openIn?: number;
}
const LEADS: LeadSpec[] = [
  { id: 'ld-01', name: '임채원', stage: 'INQUIRY', ago: 0, region: '인천 연수구 송도동', address: '인천광역시 연수구 송도과학로 32 상가 1층', budget: '1억 5천', source: '홈페이지 문의', memo: '송도 신도시 아파트 단지 상가 희망. 저녁 시간 통화 원함.' },
  { id: 'ld-02', name: '김민성', stage: 'INQUIRY', ago: 1, region: '경기 평택시 소사벌', address: '경기도 평택시 비전동 1078 일대', budget: '1억 2천', source: '네이버 블로그', memo: '현재 치킨집 운영 중, 업종 전환 고려. 평택고덕점 매출 궁금해함.' },
  { id: 'ld-03', name: '이정아', stage: 'INQUIRY', ago: 3, region: '충남 천안시 신방동', address: '충청남도 천안시 동남구 신방동 640', budget: '1억', source: '전화 문의', memo: '부부 운영 예정. 창업 자금 대출 상담 필요.' },
  { id: 'ld-04', name: '박성훈', stage: 'CONSULTING', ago: 6, region: '경기 용인시 수지구', address: '경기도 용인시 수지구 풍덕천로 120', budget: '2억', source: '창업박람회 (코엑스)', memo: '1차 미팅 완료. 수지 · 죽전 두 곳 후보. 투자형 운영 아님 (직접 운영).' },
  { id: 'ld-05', name: '최윤서', stage: 'CONSULTING', ago: 9, region: '대전 유성구 봉명동', address: '대전광역시 유성구 봉명동 1019', budget: '1억 8천', source: '지인 소개 (공도점 점장)', memo: '대학가 상권. 둔산점과 거리 확인 필요 (약 6km).' },
  { id: 'ld-06', name: '정해진', stage: 'SITE_REVIEW', ago: 15, region: '경기 시흥시 배곧', address: '경기도 시흥시 배곧4로 32 1층', budget: '2억', source: '인스타 DM', memo: '후보 점포 실평수 32평, 권리금 4천. 주차 가능.' },
  { id: 'ld-07', name: '한도윤', stage: 'SITE_REVIEW', ago: 19, region: '충북 청주시 오창', address: '충청북도 청주시 청원구 오창읍 중심상업1로 12', budget: '1억 6천', source: '전화 문의', memo: '율량점과 상권 겹치는지 확인. 오창 산단 직장인 점심 수요 큼.' },
  { id: 'ld-08', name: '오세린', stage: 'DISCLOSED', ago: 21, region: '경기 하남시 미사', address: '경기도 하남시 미사강변중앙로 190 1층', budget: '2억 2천', source: '홈페이지 문의', memo: '정보공개서 이메일 + 출력본 전달. 계약 희망일 다음 주.', disclosedAgo: 10, advised: false, nearbyDoc: true },
  { id: 'ld-09', name: '윤재석', stage: 'DISCLOSED', ago: 26, region: '경기 김포시 구래동', address: '경기도 김포시 김포한강9로 75 1층', budget: '1억 7천', source: '창업박람회 (킨텍스)', memo: '숙려 기간 지남. 계약서 초안 보낼 것.', disclosedAgo: 16, advised: false, nearbyDoc: true },
  { id: 'ld-10', name: '서지안', stage: 'DISCLOSED', ago: 18, region: '세종 보람동', address: '세종특별자치시 보람동 660 1층', budget: '1억 9천', source: '지인 소개 (세종나성점 점주)', memo: '가맹거래사 자문 받음 (7일 적용). 인근 가맹점 현황 문서 아직.', disclosedAgo: 3, advised: true, nearbyDoc: false },
  { id: 'ld-11', name: '배현우', stage: 'CONTRACTED', ago: 52, region: '경기 광명시 철산동', address: '경기도 광명시 철산로 30', budget: '2억', source: '네이버 블로그', memo: '가맹계약 완료. 점포 2곳 중 고르는 중.', disclosedAgo: 34, advised: false, nearbyDoc: true, contractedAgo: 12, openIn: 75 },
  { id: 'ld-12', name: '문서연', stage: 'PREPARING', ago: 88, region: '인천 연수구 송도', address: '인천광역시 연수구 센트럴로 160 1층', budget: '2억 5천', source: '홈페이지 문의', memo: '인테리어 70%. 철판 테이블 다음 주 설치.', storeId: 'st-17', disclosedAgo: 70, advised: false, nearbyDoc: true, contractedAgo: 52, openIn: 48 },
  { id: 'ld-13', name: '황준서', stage: 'TRAINING', ago: 110, region: '경기 성남시 판교', address: '경기도 성남시 분당구 판교역로 166 B1', budget: '2억 8천', source: '창업박람회 (코엑스)', memo: '본사 조리 교육 2주 차. 오픈 리허설 날짜 확정 필요.', storeId: 'st-16', disclosedAgo: 95, advised: true, nearbyDoc: true, contractedAgo: 80, openIn: 16 },
  { id: 'ld-14', name: '권나은', stage: 'OPENED', ago: 520, region: '경기 수원시 광교', address: '경기도 수원시 영통구 광교중앙로 140 1층', budget: '2억', source: '지인 소개', memo: '오픈 완료. 오픈 첫 달 매출 목표 120% 달성.', storeId: 'st-15', disclosedAgo: 470, advised: false, nearbyDoc: true, contractedAgo: 450, openIn: -420 },
  { id: 'ld-15', name: '신동현', stage: 'OPENED', ago: 610, region: '경기 이천시 중리', address: '경기도 이천시 중리천로 36 1층', budget: '1억 6천', source: '전화 문의', memo: '오픈 완료.', storeId: 'st-14', disclosedAgo: 560, advised: false, nearbyDoc: true, contractedAgo: 540, openIn: -510 },
  { id: 'ld-16', name: '배수민', stage: 'ON_HOLD', ago: 45, region: '경기 오산시 운암', address: '경기도 오산시 운암로 51', budget: '1억', source: '인스타 DM', memo: '자금 마련 후 3월에 다시 연락하기로.' },
  { id: 'ld-17', name: '조하람', stage: 'ON_HOLD', ago: 80, region: '충남 당진시 읍내동', address: '충청남도 당진시 당진중앙2로 77', budget: '1억 3천', source: '전화 문의', memo: '후보 점포 계약 무산. 다른 점포 찾는 중.' },
  { id: 'ld-18', name: '남궁현', stage: 'CONSULTING', ago: 4, region: '경기 화성시 봉담', address: '경기도 화성시 봉담읍 동화길 45', budget: '1억 4천', source: '유튜브 광고', memo: '동탄호수점 방문 후 문의. 2차 상담 예약.' },
];

const leadNext = (l: LeadSpec, co: Brief['coolingOff']): string => {
  switch (l.stage) {
    case 'INQUIRY':
      return '첫 상담 전화 · 창업 안내 자료 보내기';
    case 'CONSULTING':
      return '희망 상권 받아 상권 검토 일정 잡기';
    case 'SITE_REVIEW':
      return '후보 점포 상권 분석 결과 전달 · 정보공개서 제공';
    case 'DISCLOSED':
      return co && co.left > 0 ? `숙려 기간이 끝나면(${md(co.okFrom)}) 가맹계약` : '가맹계약서 작성 · 서명 요청';
    case 'CONTRACTED':
      return '점포 임대차 계약 · 인테리어 일정 잡기';
    case 'PREPARING':
      return '인테리어 · 설비 마무리, 위생교육 · 영업신고';
    case 'TRAINING':
      return '본사 조리 교육 마무리 · 오픈 리허설';
    case 'OPENED':
      return '오픈 후 30일 점검 방문';
    default:
      return '재연락 일정 확인';
  }
};

function leadFull(l: LeadSpec): Full {
  const si = stageIdx(l.stage);
  const disclosedAt = l.disclosedAgo != null ? ymd(-l.disclosedAgo) : null;
  let co: Brief['coolingOff'] = null;
  if (disclosedAt && l.stage === 'DISCLOSED') {
    const okFrom = addDays(disclosedAt, l.advised ? 7 : 14);
    co = { okFrom, left: off(okFrom) };
  }
  const late = CHK_DONE[l.stage];
  const checklist = Object.fromEntries(LEAD_META.checklist.map((c, i) => [c, late != null && i < late]));
  const warnings: string[] = [];
  if (co && co.left > 0) warnings.push(`정보공개서 제공 후 숙려 기간이 끝나지 않았어요 (D-${co.left}). 계약 · 가맹금 수령은 ${md(co.okFrom)}부터 가능해요`);
  if (disclosedAt && !l.nearbyDoc) warnings.push('인근 가맹점 현황 문서를 아직 주지 않았어요. 정보공개서와 함께 줘야 해요');
  const created = iso(-l.ago, 10 + (l.ago % 8), (l.ago * 7) % 60);
  const acts: Full['activities'] = [];
  const add = (kind: 'note' | 'stage', body: string, a: number) => acts.push({ id: `${l.id}-a${acts.length + 1}`, kind, body, at: iso(-a, 11 + (acts.length % 7), (a * 13) % 60) });
  add('stage', `문의 등록 (${l.source})`, l.ago);
  if (si >= 1 && si !== 8) add('note', '전화 상담 · 창업 비용 안내 자료 카톡 전송', Math.max(0, l.ago - 2));
  if (si >= 2 && si !== 8) add('stage', '상권 검토로 옮김 · 후보 점포 현장 확인', Math.max(0, l.ago - 5));
  if (disclosedAt) add('stage', `정보공개서 제공 (이메일 · 출력본)${l.advised ? ' · 가맹거래사 자문 확인' : ''}`, l.disclosedAgo!);
  if (l.contractedAgo != null) add('stage', '가맹계약 체결 · 가맹금 예치 확인', l.contractedAgo);
  if (si >= 5 && si !== 8) add('note', '인테리어 업체 미팅 · 공정표 받음', Math.max(0, (l.contractedAgo ?? 10) - 14));
  if (si >= 6 && si !== 8) add('stage', '본사 조리 교육 시작 (점주 · 주방 2명)', Math.max(0, (l.openIn ?? 0) + 30 > 0 ? 14 : 1));
  if (l.stage === 'OPENED') add('stage', '오픈', -(l.openIn ?? -1));
  if (l.stage === 'ON_HOLD') add('stage', `보류: ${l.memo}`, Math.max(0, l.ago - 10));
  add('note', l.memo, Math.max(0, Math.min(l.ago, 1)));
  acts.sort((a, b) => (a.at < b.at ? 1 : -1));
  const store = l.storeId ? storeById(l.storeId) : null;
  return {
    id: l.id,
    name: l.name,
    region: l.region,
    budget: l.budget,
    source: l.source,
    stage: l.stage,
    stageName: LEAD_META.stages[si].label,
    stageIndex: si,
    next: leadNext(l, co),
    coolingOff: co,
    checklistDone: late ?? null,
    checklistTotal: LEAD_META.checklist.length,
    openTarget: l.openIn != null ? (store && l.stage === 'OPENED' ? store.contractStart : ymd(l.openIn)) : si >= 2 && si !== 8 ? ymd(90 + (l.ago % 30)) : null,
    createdAt: created,
    updatedAt: acts[0]?.at ?? created,
    phone: `010-${rint(l.id + 'p1', 2000, 9899)}-${rint(l.id + 'p2', 1000, 9999)}`,
    address: l.address,
    memo: l.memo,
    storeId: l.storeId ?? null,
    disclosedAt,
    disclosedHow: disclosedAt ? (l.advised ? '이메일 (PDF) · 가맹거래사 자문 확인서 받음' : '이메일 (PDF) · 출력본 직접 전달') : null,
    advised: !!l.advised,
    nearbyDoc: !!l.nearbyDoc,
    contractedAt: l.contractedAgo != null ? ymd(-l.contractedAgo) : null,
    checklist,
    warnings,
    activities: acts,
  };
}
const toBrief = (f: Full): Brief => ({
  id: f.id,
  name: f.name,
  region: f.region,
  budget: f.budget,
  source: f.source,
  stage: f.stage,
  stageName: f.stageName,
  stageIndex: f.stageIndex,
  next: f.next,
  coolingOff: f.coolingOff,
  checklistDone: f.checklistDone,
  checklistTotal: f.checklistTotal,
  openTarget: f.openTarget,
  createdAt: f.createdAt,
  updatedAt: f.updatedAt,
});
const leadsAll = () => LEADS.map(leadFull).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
const leadById = (id: string) => leadFull(LEADS.find((l) => l.id === id) ?? LEADS[0]);

function leadSummary(): LeadSummary {
  const all = leadsAll();
  const byStage: Partial<Record<LeadStage, number>> = {};
  for (const l of all) byStage[l.stage] = (byStage[l.stage] ?? 0) + 1;
  return {
    active: all.filter((l) => l.stage !== 'OPENED' && l.stage !== 'ON_HOLD').length,
    newThisMonth: LEADS.filter((l) => ymd(-l.ago).startsWith(ym())).length,
    waiting: byStage.DISCLOSED ?? 0,
    opening: (byStage.CONTRACTED ?? 0) + (byStage.PREPARING ?? 0) + (byStage.TRAINING ?? 0),
    byStage,
  };
}

function leadSave(ctx: Ctx, id: string) {
  const base = id.startsWith('ld-new') ? leadFull({ ...LEADS[0], id, name: '새 문의', memo: '새로 등록한 문의' }) : leadById(id);
  const b = (ctx.body ?? {}) as Partial<Full> & { note?: string };
  const stage = (b.stage ?? base.stage) as LeadStage;
  const si = stageIdx(stage);
  const lead: Full = {
    ...base,
    ...Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined && v !== '')),
    stage,
    stageIndex: si,
    stageName: LEAD_META.stages[si].label,
    updatedAt: new Date().toISOString(),
    activities: b.note ? [{ id: `${id}-n${Date.now()}`, kind: 'note', body: b.note, at: new Date().toISOString() }, ...base.activities] : base.activities,
  };
  const warnings = lead.coolingOff && lead.coolingOff.left > 0 && si >= 4 && si !== 8 ? [`숙려 기간 전에 계약 단계로 옮겼어요. ${md(lead.coolingOff.okFrom)}부터 계약할 수 있어요`] : [];
  return { lead, warnings };
}

const leadRoutes: Route[] = [
  get('leads/meta', LEAD_META),
  get('leads/summary', () => leadSummary()),
  get('leads', (ctx) => {
    const f = ctx.query.get('stage') ?? 'act';
    const all = leadsAll();
    const rows = f === 'all' ? all : f === 'act' ? all.filter((l) => l.stage !== 'OPENED' && l.stage !== 'ON_HOLD') : all.filter((l) => l.stage === f);
    return rows.map(toBrief);
  }),
  get('leads/:id', (ctx) => leadById(ctx.params.id)),
  post('leads', (ctx) => leadSave(ctx, `ld-new-${Date.now().toString(36)}`)),
  patch('leads/:id', (ctx) => leadSave(ctx, ctx.params.id)),
  del('leads/:id', () => ({ ok: true })),
];

// ═════════════════════════════════════════════════════════
// 계약서 (contracts)
// ═════════════════════════════════════════════════════════
interface SrvSigner {
  id: string;
  role: string;
  name: string;
  status: '서명' | '열람' | '대기' | '작성중';
  signedAt: string | null;
  phone?: string | null;
  email?: string | null;
  link?: string | null;
  inputs?: Record<string, string> | null;
  signature?: string | null;
}
interface SrvContract {
  id: string;
  tpl: string;
  kind: string;
  title: string;
  status: 'DRAFT' | 'SENT' | 'SIGNED' | 'EXPIRED' | 'CANCELED';
  storeId: string | null;
  storeName: string | null;
  startsAt: string | null;
  endsAt: string | null;
  updatedAt: string;
  signerStatus: SrvSigner[];
  body?: string;
  fields?: Record<string, string>;
  roles?: { role: string; fields: string[]; spots: number }[];
  docHash?: string | null;
  hash?: string | null;
  voidReason?: string | null;
  events?: { at: string; ev: string }[];
  warnings?: string[];
  signers?: SrvSigner[];
}
type Tpl = 'franchise' | 'disclosure' | 'nda' | 'blank';

const TPL_NDA = `비 밀 유 지 서 약 서

본인 {{성명}}은(는) 주식회사 푸름에프엔비(안성깍뚜기)와의 {{관계(직원/협력업체)}} 관계에서 알게 된 레시피, 양념 배합, 원가, 가맹점 정보 등 일체의 영업비밀을 재직(계약) 중은 물론 종료 후에도 제3자에게 누설하거나 부정하게 사용하지 않을 것을 서약합니다.
위반 시 관계 법령에 따른 민·형사상 책임을 집니다.

서약일 : {{계약일}}
서약자 : {{성명}}  [[서명:을]]
연락처 : {{을:연락처}}`;
const TPL_BLANK = `계 약 서

{{갑}}(이하 "갑")과 {{을}}(이하 "을")은 다음과 같이 계약한다.

제1조 (목적) {{목적}}
제2조 (기간) {{계약 시작일}} ~ {{계약 종료일}}
제3조 (금액) {{금액}}

계약일 : {{계약일}}

갑 : {{갑}}  [[서명:갑]]
을 : {{을}}  [[서명:을]]`;
const tplBody = (t: Tpl) => (t === 'franchise' ? TPL_FRANCHISE : t === 'disclosure' ? TPL_DISCLOSURE : t === 'nda' ? TPL_NDA : TPL_BLANK);
const tplKind = (t: Tpl) => (t === 'nda' ? '본사' : t === 'blank' ? '기타' : '가맹');

const uniq = <T>(xs: T[]) => [...new Set(xs)];
const docRoleFields = (body: string, role: string) => uniq([...body.matchAll(/\{\{\s*([^}:]+?)\s*:\s*([^}]+?)\s*\}\}/g)].filter((m) => m[1] === role).map((m) => m[2]));
const docSignRoles = (body: string) => uniq([...body.matchAll(/\[\[\s*서명\s*:\s*([^\]]+?)\s*\]\]/g)].map((m) => m[1]));
const docSignSpots = (body: string, role: string) => [...body.matchAll(/\[\[\s*서명\s*:\s*([^\]]+?)\s*\]\]/g)].filter((m) => m[1] === role).length;
const rolesOf = (body: string) => uniq([...docSignRoles(body), ...[...body.matchAll(/\{\{\s*([^}:]+?)\s*:\s*[^}]+?\s*\}\}/g)].map((m) => m[1])]).map((role) => ({ role, fields: docRoleFields(body, role), spots: docSignSpots(body, role) }));

const HQ_SIGNER = { role: '갑', name: '주식회사 푸름에프엔비 (대표 김영진)', phone: '031-675-0000', email: 'anseongkkakdugi@gmail.com' };

interface CSpec {
  id: string;
  tpl: Tpl;
  title: string;
  status: SrvContract['status'];
  storeId?: string;
  /** 을(상대) 정보, 매장이 있으면 점주 */
  party?: { name: string; phone: string; email: string };
  ago: number;
  fields: Record<string, string>;
  /** 서명자 상태: [갑, 을] 또는 [을] */
  st: SrvSigner['status'][];
  startsAt?: string;
  endsAt?: string;
  voidReason?: string;
  warnings?: string[];
}

function franchiseFields(s: DemoStore, signedYmd: string, disclosedYmd: string, kind = '신규'): Record<string, string> {
  return {
    점포명: s.name,
    '가맹점 사장님명': s.ownerName,
    계약체결일: signedYmd,
    '계약 형태': kind,
    특약사항: kind === '갱신' ? '갱신가맹비 3,300,000원 (부가세 포함) · 인테리어 리뉴얼은 갱신 후 1년 안에 진행' : '오픈 후 3개월 로열티 50% 감면',
    점포소재지: s.address,
    영업지역: '가맹점 중앙 기준 반경 500m (특수상권 제외)',
    가입비: kind === '갱신' ? '3,300,000원' : '22,000,000원',
    교육비: '3,300,000원',
    계약이행보증금: '2,000,000원',
    로열티: s.royaltyType === 'FIXED' ? `월 ${s.royaltyValue.toLocaleString('ko-KR')}원 (부가세 별도, 매월 5일까지 납부)` : '월 매출액의 2.2% (부가세 포함, 매월 5일까지 납부)',
    '가맹비 비고': '정보공개서 기준',
    '정보공개서 제공일': disclosedYmd,
  };
}

function contractSpecs(): CSpec[] {
  const st = (id: string) => storeById(id);
  const owner = (s: DemoStore) => ({ name: s.ownerName, phone: s.ownerPhone, email: s.ownerEmail });
  const out: CSpec[] = [];
  // 완료된 가맹계약 (매장 계약 기간 그대로)
  for (const id of ['st-03', 'st-04', 'st-05', 'st-06', 'st-07', 'st-09', 'st-10', 'st-11', 'st-13', 'st-14', 'st-15']) {
    const s = st(id);
    const renewal = s.contractStart < ymd(-365 * 3);
    out.push({
      id: `ct-${id.slice(3)}`,
      tpl: 'franchise',
      title: `안성깍뚜기 가맹계약서 - ${s.name}`,
      status: 'SIGNED',
      storeId: id,
      party: owner(s),
      ago: Math.max(4, -off(s.contractStart) + 3),
      fields: franchiseFields(s, addDays(s.contractStart, -10), addDays(s.contractStart, -30), renewal ? '신규' : '신규'),
      st: ['서명', '서명'],
      startsAt: s.contractStart,
      endsAt: s.contractEnd,
    });
  }
  const s8 = st('st-08');
  out.push({ id: 'ct-08', tpl: 'franchise', title: `안성깍뚜기 가맹계약서 (갱신) - ${s8.name}`, status: 'SENT', storeId: 'st-08', party: owner(s8), ago: 2, fields: franchiseFields(s8, ymd(5), ymd(-20), '갱신'), st: ['대기', '열람'], startsAt: ymd(14), endsAt: ymd(14 + 365 * 3) });
  const s16 = st('st-16');
  out.push({ id: 'ct-16', tpl: 'franchise', title: `안성깍뚜기 가맹계약서 - ${s16.name}`, status: 'SENT', storeId: 'st-16', party: owner(s16), ago: 6, fields: franchiseFields(s16, ymd(-6), ymd(-95)), st: ['대기', '서명'], startsAt: s16.contractStart, endsAt: s16.contractEnd });
  const s17 = st('st-17');
  out.push({ id: 'ct-17', tpl: 'franchise', title: `안성깍뚜기 가맹계약서 - ${s17.name}`, status: 'SENT', storeId: 'st-17', party: owner(s17), ago: 1, fields: franchiseFields(s17, ymd(-1), ymd(-70)), st: ['대기', '대기'], startsAt: s17.contractStart, endsAt: s17.contractEnd });
  const s12 = st('st-12');
  out.push({ id: 'ct-12', tpl: 'franchise', title: `안성깍뚜기 가맹계약서 - ${s12.name}`, status: 'EXPIRED', storeId: 'st-12', party: owner(s12), ago: 30, fields: franchiseFields(s12, ymd(-45), ymd(-60), '명의변경'), st: ['대기', '열람'], startsAt: s12.contractStart, endsAt: s12.contractEnd });
  // 창업 문의에서 만든 초안 (숙려 기간 경고)
  out.push({
    id: 'ct-l08',
    tpl: 'franchise',
    title: '안성깍뚜기 가맹계약서 - 오세린',
    status: 'DRAFT',
    party: { name: '오세린', phone: '010-4821-3307', email: 'serin.oh@example.com' },
    ago: 0,
    fields: { ...franchiseFields({ ...s17, name: '안성깍두기 미사강변점', ownerName: '오세린', address: '경기도 하남시 미사강변중앙로 190 1층' }, ymd(4), ymd(-10)), 특약사항: '없음' },
    st: ['작성중', '작성중'],
    startsAt: ymd(30),
    endsAt: ymd(30 + 365 * 3),
    warnings: ['정보공개서 제공일부터 계약체결일까지 14일이 안 돼요 (14일 숙려 기간). 계약체결일을 미루거나 날짜를 확인해 주세요'],
  });
  const s18 = st('st-18');
  out.push({ id: 'ct-18', tpl: 'franchise', title: `안성깍뚜기 가맹계약서 (양수도) - ${s18.name}`, status: 'CANCELED', storeId: 'st-18', party: owner(s18), ago: 40, fields: franchiseFields(s18, ymd(-42), ymd(-70), '양수도'), st: ['대기', '열람'], voidReason: '양수인 자금 사정으로 양수도 계약 무산 · 점포 영업 종료', startsAt: ymd(-30), endsAt: ymd(-30 + 365 * 3) });
  // 정보공개서 제공 확인서
  out.push({ id: 'cd-16', tpl: 'disclosure', title: `가맹계약서·정보공개서 사전 제공 확인서 - ${s16.name}`, status: 'SIGNED', storeId: 'st-16', party: owner(s16), ago: 95, fields: { '정보공개서 제공일': ymd(-95), '제공 방법': '전자문서(카카오톡 링크) 및 출력물', 성명: s16.ownerName }, st: ['서명'] });
  out.push({ id: 'cd-l09', tpl: 'disclosure', title: '가맹계약서·정보공개서 사전 제공 확인서 - 윤재석', status: 'SIGNED', party: { name: '윤재석', phone: '010-7732-1184', email: 'jaeseok.yoon@example.com' }, ago: 16, fields: { '정보공개서 제공일': ymd(-16), '제공 방법': '전자문서(카카오톡 링크) 및 출력물', 성명: '윤재석' }, st: ['서명'] });
  out.push({ id: 'cd-l10', tpl: 'disclosure', title: '가맹계약서·정보공개서 사전 제공 확인서 - 서지안', status: 'SENT', party: { name: '서지안', phone: '010-5519-2046', email: 'jian.seo@example.com' }, ago: 3, fields: { '정보공개서 제공일': ymd(-3), '제공 방법': '이메일(PDF)', 성명: '서지안' }, st: ['열람'] });
  // 본사 계약서 (비밀유지 서약 · 위탁)
  const staff: [string, string, string, SrvSigner['status'], number][] = [
    ['이수민', '직원', 'sumin@example.com', '서명', 300],
    ['박준호', '직원', 'junho@example.com', '서명', 260],
    ['김하늘', '직원', 'haneul@example.com', '서명', 180],
    ['정우진', '직원', 'woojin@example.com', '대기', 2],
    ['바다수산 조광호', '협력업체', 'bada@example.com', '서명', 120],
    ['한결물류 유재혁', '협력업체', 'hangyeol@example.com', '열람', 4],
  ];
  staff.forEach(([name, rel, email, s, a], i) =>
    out.push({
      id: `cn-${i + 1}`,
      tpl: 'nda',
      title: `비밀유지 서약서 - ${name}`,
      status: s === '서명' ? 'SIGNED' : 'SENT',
      party: { name, phone: `010-${rint(name + 'p', 2000, 9899)}-${rint(name + 'q', 1000, 9999)}`, email },
      ago: a,
      fields: { 성명: name, '관계(직원/협력업체)': rel, 계약일: ymd(-a) },
      st: [s],
    }),
  );
  // 기타 계약서
  const blank: [string, string, string, string, SrvContract['status'], number, SrvSigner['status'][]][] = [
    ['냉동 물류 위탁 계약', '한결물류 (냉동 배송)', '가맹점 냉동 · 냉장 식자재 주 6회 배송 위탁', '월 8,800,000원 (부가세 별도, 배송 건수 정산)', 'SIGNED', 200, ['서명', '서명']],
    ['쭈꾸미 원물 공급 계약', '바다수산', '손질 쭈꾸미 원물 월 4톤 공급 · 품질 규격 (마리당 25~35g)', 'kg당 9,800원 (분기별 시세 조정)', 'SIGNED', 150, ['서명', '서명']],
    ['본사 홍보 영상 제작 계약', '스튜디오 밝음', '브랜드 소개 영상 1편(90초) · 숏폼 6편 제작', '6,600,000원 (부가세 포함, 착수 50% · 납품 50%)', 'SENT', 5, ['서명', '열람']],
    ['직영 공도점 인테리어 보수 계약', '하나인테리어', '공도점 홀 바닥 · 조명 교체 공사 (영업 휴무일 2일)', '14,300,000원 (부가세 포함)', 'DRAFT', 0, ['작성중', '작성중']],
    ['인스타그램 광고 대행 계약', '모먼트애드', '인스타그램 · 스레드 지역 타깃 광고 운영 대행', '월 1,650,000원 (광고비 별도)', 'CANCELED', 25, ['서명', '대기']],
  ];
  blank.forEach(([t, party, goal, amount, status, a, sts], i) => {
    const start = ymd(-a + 3);
    out.push({
      id: `cb-${i + 1}`,
      tpl: 'blank',
      title: `${t} - ${party}`,
      status,
      party: { name: `${party} 대표`, phone: `010-${rint(t + 'p', 2000, 9899)}-${rint(t + 'q', 1000, 9999)}`, email: `contact${i + 1}@example.com` },
      ago: a,
      fields: { 갑: '주식회사 푸름에프엔비', 을: party, 목적: goal, '계약 시작일': start, '계약 종료일': addDays(start, 364), 금액: amount, 계약일: ymd(-a) },
      st: sts,
      startsAt: start,
      endsAt: addDays(start, 364),
      voidReason: status === 'CANCELED' ? '광고 성과 기준 협의가 안 돼 계약 전 취소' : undefined,
    });
  });
  return out;
}

function contractOf(c: CSpec, detail: boolean): SrvContract {
  const body = tplBody(c.tpl);
  const s = c.storeId ? storeById(c.storeId) : null;
  const solo = c.tpl === 'disclosure' || c.tpl === 'nda';
  const party = c.party ?? { name: '상대방', phone: '010-0000-0000', email: 'party@example.com' };
  const people = solo ? [{ role: '을', ...party }] : [HQ_SIGNER, { role: '을', ...party }];
  const created = iso(-c.ago, 10, 15);
  const signedAt = (i: number) => iso(-c.ago + Math.min(c.ago, i + 1), 14 + i * 2, 10 + i * 17);
  const signers: SrvSigner[] = people.map((p, i) => {
    const status = c.st[i] ?? '대기';
    const signed = status === '서명';
    const inputs: Record<string, string> = {};
    if (signed)
      for (const k of docRoleFields(body, p.role))
        inputs[k] = k === '자택 주소' ? (s ? s.address.replace(/ \d+층$/, ` ${rint(p.name, 101, 1204)}호`) : '경기도 안성시 대덕면 내리 23') : k === '연락처' ? p.phone : k === '주민번호 앞자리' ? ownerBirth(s ?? STORES[0]).replace(/^19|\./g, '') : '확인';
    return {
      id: `${c.id}-s${i}`,
      role: p.role,
      name: p.name,
      status,
      signedAt: signed ? signedAt(p.role === '갑' ? 1 : 0) : null,
      phone: p.phone,
      email: p.email,
      link: c.status === 'SENT' && !signed ? `https://sign.example.com/c/${hex(c.id + p.role, 20)}` : null,
      inputs: signed ? inputs : {},
      signature: signed ? signature(c.id + p.role) : null,
    };
  });
  const list: SrvContract = {
    id: c.id,
    tpl: c.tpl,
    kind: tplKind(c.tpl),
    title: c.title,
    status: c.status,
    storeId: c.storeId ?? null,
    storeName: s?.name ?? null,
    startsAt: c.startsAt ?? (c.fields['계약 시작일'] || null),
    endsAt: c.endsAt ?? (c.fields['계약 종료일'] || null),
    updatedAt: c.status === 'SIGNED' ? signedAt(1) : iso(-c.ago, 16, 40),
    signerStatus: signers.map(({ inputs: _i, signature: _s, link: _l, ...x }) => x),
  };
  if (!detail) return list;
  const events: { at: string; ev: string }[] = [{ at: created, ev: `작성 (${ME_HQ.name})` }];
  if (c.status !== 'DRAFT') events.push({ at: iso(-c.ago, 11, 2), ev: '서명 요청 시작 · 문서 지문 기록' });
  signers.forEach((x) => {
    if (x.status === '열람' || x.status === '서명') events.push({ at: iso(-c.ago, 12 + (x.role === '갑' ? 3 : 0), 40), ev: `${x.role} ${x.name} 열람` });
    if (x.signedAt) events.push({ at: x.signedAt, ev: `${x.role} ${x.name} 서명` });
  });
  if (c.status === 'SIGNED') events.push({ at: list.updatedAt, ev: '모두 서명 · 완료본 지문 기록' });
  if (c.status === 'EXPIRED') events.push({ at: iso(-c.ago + 14, 0, 0), ev: '서명 기한(14일)이 지나 만료' });
  if (c.status === 'CANCELED') events.push({ at: iso(-c.ago + 3, 17, 5), ev: `폐기 (${ME_HQ.name}) · ${c.voidReason ?? ''}` });
  events.sort((a, b) => (a.at < b.at ? -1 : 1));
  return {
    ...list,
    body,
    fields: c.fields,
    roles: rolesOf(body),
    docHash: c.status === 'DRAFT' ? null : hex(c.id + 'doc'),
    hash: c.status === 'SIGNED' ? hex(c.id + 'done') : null,
    voidReason: c.voidReason ?? null,
    events,
    warnings: c.warnings ?? [],
    signers,
  };
}
const contractById = (id: string) => contractSpecs().find((c) => c.id === id) ?? contractSpecs()[0];

/** 저장 요청(toDto) → 작성중 계약서 */
function contractFromBody(ctx: Ctx, id: string): SrvContract {
  const b = (ctx.body ?? {}) as { tpl?: Tpl; title?: string; storeId?: string | null; fields?: Record<string, string>; signers?: { role: string; name: string; phone?: string; email?: string }[]; startsAt?: string; endsAt?: string };
  const prev = contractSpecs().find((c) => c.id === id);
  const tpl: Tpl = b.tpl ?? prev?.tpl ?? 'blank';
  const signers = b.signers ?? [];
  const party = signers.find((x) => x.role !== '갑');
  const base = contractOf(
    {
      id,
      tpl,
      title: b.title ?? prev?.title ?? '새 계약서',
      status: 'DRAFT',
      storeId: b.storeId ?? undefined,
      party: party ? { name: party.name, phone: party.phone ?? '', email: party.email ?? '' } : prev?.party,
      ago: 0,
      fields: b.fields ?? prev?.fields ?? {},
      st: signers.map(() => '작성중'),
      startsAt: b.startsAt,
      endsAt: b.endsAt,
    },
    true,
  );
  if (signers.length) base.signers = base.signerStatus = signers.map((x, i) => ({ id: `${id}-s${i}`, role: x.role, name: x.name, status: '작성중', signedAt: null, phone: x.phone ?? null, email: x.email ?? null, link: null, inputs: {}, signature: null }));
  return base;
}

const contractRoutes: Route[] = [
  get('contracts', () => contractSpecs().map((c) => contractOf(c, false))),
  get('contracts/:id', (ctx) => contractOf(contractById(ctx.params.id), true)),
  post('contracts', (ctx) => contractFromBody(ctx, `ct-new-${Date.now().toString(36)}`)),
  patch('contracts/:id', (ctx) => contractFromBody(ctx, ctx.params.id)),
  del('contracts/:id', () => ({ ok: true })),
  post('contracts/:id/send', (ctx) => {
    const c = contractById(ctx.params.id);
    return contractOf({ ...c, status: 'SENT', st: c.st.map(() => '대기'), ago: 0 }, true);
  }),
  post('contracts/:id/void', (ctx) => {
    const c = contractById(ctx.params.id);
    return contractOf({ ...c, status: 'CANCELED', voidReason: (ctx.body as { reason?: string })?.reason ?? '본사 사정으로 폐기' }, true);
  }),
  post('contracts/:id/hq-sign', (ctx) => {
    const c = contractById(ctx.params.id);
    const st: SrvSigner['status'][] = c.st.map((x, i) => (i === 0 ? '서명' : x));
    return contractOf({ ...c, st, status: st.every((x) => x === '서명') ? 'SIGNED' : c.status }, true);
  }),
];

// ═════════════════════════════════════════════════════════
// 승인함 (approvals)
// ═════════════════════════════════════════════════════════
type AStatus = 'PENDING' | 'APPROVED' | 'EXECUTED' | 'FAILED' | 'REJECTED' | 'EXPIRED';
interface ApprovalRow {
  id: string;
  kind: string;
  title: string;
  payload: unknown;
  status: AStatus;
  requestedBy: string | null;
  reason: string | null;
  executeAt: string | null;
  error: string | null;
  createdAt: string;
  decidedAt: string | null;
}

const REVIEWS: [string, string, string][] = [
  ['쭈꾸**', '쭈꾸미가 탱글하고 양념이 딱 맞아요. 볶음밥은 꼭 드세요!! 직원분들도 친절합니다.', '맛있게 드셔 주셔서 감사합니다! 볶음밥까지 챙겨 드셨다니 저희도 뿌듯하네요. 다음에도 탱글한 쭈꾸미로 맞이하겠습니다 😊'],
  ['맛집탐방러', '웨이팅이 40분이라 좀 힘들었어요. 맛은 좋았습니다.', '오래 기다리시게 해서 죄송합니다. 주말 저녁에는 네이버 예약 · 원격 줄서기를 이용하시면 덜 기다리실 수 있어요. 맛있게 드셔 주셔서 감사합니다.'],
  ['하루한끼', '양이 예전보다 줄어든 느낌이에요. 가격은 그대로인데 아쉽네요.', '소중한 의견 감사합니다. 1인분 정량을 다시 확인하고 주방 교육을 진행했습니다. 다음 방문 때 꼭 달라진 모습 보여 드릴게요.'],
  ['dlwlsdud', '아이들이랑 왔는데 덜 매운 맛이 있어서 좋았어요. 계란찜도 서비스로 주셨어요!', '가족분들과 즐거운 시간 보내셨다니 기쁩니다. 아이들 입맛에 맞는 순한 맛도 언제든 말씀해 주세요!'],
  ['서울촌놈', '주차가 너무 불편해요. 맛은 인정.', '주차 때문에 불편하셨던 점 죄송합니다. 매장 뒤 공영주차장 1시간 무료 쿠폰을 드리고 있으니 다음에는 카운터에 말씀해 주세요.'],
];
const COMMENTS: [string, string, string][] = [
  ['@jjuggu_love', '여기 포장도 되나요?', '네! 모든 메뉴 포장 가능해요. 전화 주문하시면 도착 시간에 맞춰 준비해 드립니다 😊'],
  ['@foodie.kim', '신메뉴 왕새우 언제까지 하나요?', '겨울 시즌 메뉴로 2월 말까지 판매 예정이에요! 놓치지 마세요 🦐'],
  ['@anseong_mom', '평택에도 생겼으면 좋겠어요', '평택고덕점이 운영 중이에요! 고덕여염길 88에서 만나요 💛'],
];

function approvals(): ApprovalRow[] {
  const out: ApprovalRow[] = [];
  let n = 0;
  const add = (kind: string, title: string, payload: unknown, status: AStatus, agoMin: number, extra: Partial<ApprovalRow> = {}) => {
    n++;
    const createdAt = ago(agoMin);
    const decided = status === 'PENDING' || status === 'EXPIRED' ? null : ago(Math.max(1, agoMin - rint(`ap${n}`, 5, 180)));
    out.push({
      id: `ap-${String(n).padStart(3, '0')}`,
      kind,
      title,
      payload,
      status,
      requestedBy: pick(`rq${n}`, ['u-hq-02', 'u-hq-04', 'u-hq-04', 'routine:AI 리뷰 분석', 'routine:게시물 올리기']),
      reason: null,
      executeAt: null,
      error: null,
      createdAt,
      decidedAt: status === 'EXPIRED' ? ago(agoMin - 60 * 24 * 3) : decided,
      ...extra,
    });
  };
  const storeN = (i: number) => OPEN_STORES[i % OPEN_STORES.length];
  // 리뷰 답글
  const rv: AStatus[] = ['PENDING', 'PENDING', 'EXECUTED', 'FAILED', 'REJECTED'];
  REVIEWS.forEach(([author, original, body], i) => {
    const s = storeN(i * 3 + 2);
    add('review.reply', `${s.name} 네이버 답글`, { id: `rv-${s.id}-${100 + i}`, body, original, author }, rv[i], 30 + i * 170, {
      requestedBy: i % 2 ? 'routine:AI 리뷰 분석' : 'u-hq-04',
      ...(rv[i] === 'FAILED' ? { error: '네이버 스마트플레이스 로그인 세션이 만료됐어요. 맥미니 수집기에서 다시 로그인해 주세요' } : {}),
      ...(rv[i] === 'REJECTED' ? { reason: '사과 표현을 먼저 넣고, 쿠폰 약속은 빼 주세요' } : {}),
    });
  });
  // 인스타 · 스레드 댓글 답글
  const cv: AStatus[] = ['PENDING', 'EXECUTED', 'APPROVED'];
  COMMENTS.forEach(([author, original, body], i) =>
    add('comment.reply', `${i === 1 ? '스레드' : '인스타'} 답글`, { id: `cm-${200 + i}`, body, original, author }, cv[i], 55 + i * 240, {
      requestedBy: 'u-hq-04',
      ...(cv[i] === 'APPROVED' ? { executeAt: ago(-12) } : {}),
    }),
  );
  // 게시물 발행
  const posts: [string, string, AStatus, number][] = [
    ['겨울 신메뉴 쭈꾸미왕새우 출시 🦐 탱글한 왕새우와 매콤한 쭈꾸미의 만남! 전 매장 판매 중 #안성깍두기 #쭈꾸미맛집', 'ig', 'PENDING', 90],
    ['연말 모임은 안성깍두기에서 🎄 4인 이상 예약 시 볶음밥 2인분 서비스', 'ig', 'PENDING', 140],
    ['오늘 점심은 쭈꾸미정식 어떠세요? 12,000원으로 든든하게', 'th', 'APPROVED', 400],
    ['동탄호수점 리뉴얼 오픈 기념 이벤트 안내', 'ig', 'EXECUTED', 1800],
    ['신년 판촉 볶음밥 무료 이벤트 예고', 'ig', 'FAILED', 2600],
    ['수능 끝난 수험생 할인 (수험표 지참 10%)', 'th', 'EXPIRED', 8000],
  ];
  posts.forEach(([caption, ch, st, a], i) =>
    add(
      'post.publish',
      `${ch === 'ig' ? '인스타' : '스레드'} 게시물 · ${caption.slice(0, 18)}…`,
      { account: ch === 'ig' ? '@anseong_kkakdugi' : '@anseong_kkakdugi (스레드)', channel: ch, caption, images: [img(`post-${i}-1`, '게시물 1', 1080, 1350), img(`post-${i}-2`, '게시물 2', 1080, 1350)], scheduledAt: ago(-60 * (3 + i)) },
      st,
      a,
      {
        requestedBy: i % 2 ? 'routine:게시물 올리기' : 'u-hq-04',
        executeAt: st === 'APPROVED' || st === 'PENDING' ? ago(-60 * (3 + i)) : st === 'EXECUTED' ? ago(a - 60) : null,
        ...(st === 'FAILED' ? { error: '인스타그램 토큰이 만료됐어요 (code 190). 연동 화면에서 다시 연결해 주세요' } : {}),
      },
    ),
  );
  // 제때 발주 입력
  const orders: [number, AStatus, number][] = [
    [2, 'PENDING', 45],
    [5, 'PENDING', 70],
    [7, 'EXECUTED', 1300],
    [9, 'FAILED', 1500],
    [4, 'REJECTED', 2900],
    [11, 'EXECUTED', 4300],
  ];
  orders.forEach(([si, st, a], i) => {
    const s = storeN(si);
    const items = PRODUCTS.filter((_, k) => (k + i) % 3 !== 1)
      .slice(0, 5)
      .map((p) => ({ code: p.code, name: p.name, qty: rint(`${s.id}${p.code}${i}`, 2, 14), unit: p.unit }));
    add('jette.order', `${s.name} 제때 발주 입력 (${md(ymd(1 + (i % 2)))} 배송)`, { storeId: s.id, storeName: s.name, deliveryDate: ymd(1 + (i % 2)), items, memo: i % 2 ? '주말 단체 예약분 포함' : '정기 발주' }, st, a, {
      requestedBy: i % 2 ? 'routine:깍두기 호출' : 'u-hq-05',
      ...(st === 'FAILED' ? { error: '제때 로그인 실패: 비밀번호가 바뀌었어요. 매장 계정 연동에서 다시 넣어 주세요' } : {}),
      ...(st === 'REJECTED' ? { reason: '점주가 이미 직접 발주함 (중복)' } : {}),
    });
  });
  // 문자 · 알림톡
  const msgs: [string, string, AStatus, number][] = [
    ['발주 마감 1시간 전 안내', '[안성깍두기] 오늘 발주가 아직 없어요. 14:30에 마감됩니다. 점주 앱에서 발주해 주세요.', 'PENDING', 25],
    ['신년 판촉 동의 요청 재안내', '[안성깍두기] 신년 판촉행사 동의서 마감이 이틀 남았어요. 점주 앱 공지에서 서명해 주세요.', 'PENDING', 160],
    ['12월 로열티 청구 안내', '[안성깍두기] 12월 로열티 청구서가 발행됐어요. 납부 기한은 다음 달 5일입니다.', 'EXECUTED', 3000],
    ['위생 점검 대비 안내', '[안성깍두기] 다음 주 구청 합동 위생 점검이 있어요. 체크리스트를 확인해 주세요.', 'REJECTED', 5200],
    ['가맹계약 서명 요청', '[안성깍두기] 문서연님, "가맹계약서" 전자서명 요청입니다. 링크에서 서명해 주세요.', 'EXPIRED', 9000],
  ];
  msgs.forEach(([t, text, st, a], i) => {
    const to = OPEN_STORES.slice(i * 2, i * 2 + 3 + (i % 3)).map((s) => ({ name: `${shortName(s)} ${s.ownerName}`, phone: s.ownerPhone }));
    add('message.send', `알림톡 · ${t}`, { channel: '알림톡', template: `AK_${String(i + 1).padStart(3, '0')}`, to, text }, st, a, {
      requestedBy: 'u-hq-02',
      ...(st === 'REJECTED' ? { reason: '공지로 이미 보냄. 문자는 생략' } : {}),
    });
  });
  // 계정 삭제
  add('account.delete', '점주 계정 삭제 · 안중점 배현수', { userId: 'u-ow-18', name: '배현수', store: '안성깍두기 안중점', reason: '폐점 · 보증금 정산 완료' }, 'PENDING', 600, { requestedBy: 'u-hq-02' });
  add('account.delete', '직원 계정 삭제 · 공도점 아르바이트', { userId: 'u-st-0241', name: '최다은', store: '안성깍두기 공도점', reason: '퇴사' }, 'EXECUTED', 7000, { requestedBy: 'u-hq-02' });
  return out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}
/** AI 본사 화면(office/feed)의 결재 id(of-NN)에 맞춘 승인 항목 */
const OFFICE_APPR: Record<string, [string, string, Record<string, unknown>, AStatus]> = {
  'of-06': ['review.reply', '천안불당점 네이버 답글', { id: 'rv-st-05-2pt', author: '쭈린이', original: '쭈꾸미가 너무 질겼어요. 예전 맛이 아니네요.', body: '소중한 의견 감사합니다, 고객님. 쭈꾸미가 질기게 느껴지셨다니 정말 죄송해요. 조리 시간을 다시 확인하고 직원 교육을 마쳤어요.' }, 'PENDING'],
  'of-07': ['post.publish', '인스타 게시물 · 12월 연말 이벤트', { account: '@anseong_kkakdugi', channel: 'ig', caption: '🎄 연말엔 쭈꾸미! 12/20~12/31 4인 세트 주문 시 깍두기볶음밥 무료. #안성깍두기 #연말모임', images: [img('insta-xmas', '연말 이벤트', 1080, 1350)], scheduledAt: ago(-120) }, 'PENDING'],
  'of-08': ['post.publish', '겨울 신메뉴 포스터 시안 게시', { account: '@anseong_kkakdugi', channel: 'ig', caption: '겨울 신메뉴 쭈꾸미왕새우 출시 🦐 탱글한 왕새우와 매콤한 쭈꾸미', images: [img('poster-a', '포스터 A안', 1080, 1350), img('poster-b', '포스터 B안', 1080, 1350)], scheduledAt: ago(-240) }, 'PENDING'],
  'of-09': ['post.publish', '네이버 플레이스 소식 · 연말 이벤트', { account: '네이버 플레이스 (18개 매장)', channel: 'nv', caption: '연말 이벤트: 4인 세트 주문 시 깍두기볶음밥 무료 (12/20~12/31)', images: [img('nv-xmas', '플레이스 소식', 1080, 1080)], scheduledAt: ago(300) }, 'EXECUTED'],
  'of-10': ['message.send', '알림톡 · 11월 로열티 청구 안내', { channel: '알림톡', template: 'AK_010', to: OPEN_STORES.filter((s) => s.type === 'FRANCHISE').slice(0, 4).map((s) => ({ name: `${shortName(s)} ${s.ownerName}`, phone: s.ownerPhone })), text: '[안성깍두기] 11월 로열티 청구서가 발행됐어요. 납부 기한은 다음 달 5일입니다.' }, 'EXECUTED'],
  'of-11': ['comment.reply', '동탄호수점 인스타 답글', { id: 'cm-st-04-77', author: '@dongtan_foodie', original: '주말 웨이팅 몇 분 정도인가요?', body: '주말 저녁은 30분 정도 기다리실 수 있습니다. 원격 줄서기를 이용해 주세요.' }, 'REJECTED'],
  'of-16': ['post.publish', '스레드 연말 게시글', { account: '@anseong_kkakdugi (스레드)', channel: 'th', caption: '올해도 안성깍두기를 찾아 주셔서 감사합니다. 연말 모임은 쭈꾸미로! 🦑', images: [img('th-xmas', '스레드 연말', 1080, 1080)], scheduledAt: ago(200) }, 'EXECUTED'],
};
const OFFICE_DONE = new Map<string, AStatus>();
function officeApproval(id: string): ApprovalRow {
  const n = Number(id.slice(3)) || 1;
  const [kind, title, payload, status] = OFFICE_APPR[id] ?? ['post.publish', `AI 본사 결재 ${id}`, { channel: 'ig', caption: '안성깍두기 소식 게시물 초안', images: [img(id, '게시물', 1080, 1350)], scheduledAt: ago(-60) }, 'PENDING' as AStatus];
  const st = OFFICE_DONE.get(id) ?? status;
  return {
    id,
    kind,
    title,
    payload,
    status: st,
    requestedBy: 'routine:AI 본사',
    reason: st === 'REJECTED' ? '말투가 너무 딱딱해요' : null,
    executeAt: kind === 'post.publish' ? ((payload as { scheduledAt?: string }).scheduledAt ?? null) : null,
    error: null,
    createdAt: ago(30 + n * 25),
    decidedAt: st === 'PENDING' ? null : ago(n * 20),
  };
}
const approvalById = (id: string) => (id.startsWith('of-') ? officeApproval(id) : (approvals().find((a) => a.id === id) ?? approvals()[0]));

const approvalRoutes: Route[] = [
  get('approvals', (ctx) => {
    const s = ctx.query.get('status');
    const all = approvals();
    return s ? all.filter((a) => a.status === s) : all;
  }),
  get('approvals/:id', (ctx) => approvalById(ctx.params.id)),
  patch('approvals/:id', (ctx) => ({ ...approvalById(ctx.params.id), payload: (ctx.body as { payload?: unknown })?.payload ?? approvalById(ctx.params.id).payload })),
  post('approvals/:id/approve', (ctx) => {
    const id = ctx.params.id;
    if (id.startsWith('of-')) {
      officeDecide(id, 'ok');
      OFFICE_DONE.set(id, 'EXECUTED');
    }
    return { ...approvalById(id), status: 'EXECUTED', decidedAt: new Date().toISOString() };
  }),
  post('approvals/:id/reject', (ctx) => {
    const id = ctx.params.id;
    const reason = (ctx.body as { reason?: string })?.reason || '반려';
    if (id.startsWith('of-')) {
      officeDecide(id, 'cancel');
      OFFICE_DONE.set(id, 'REJECTED');
    }
    return { ...approvalById(id), status: 'REJECTED', reason, decidedAt: new Date().toISOString() };
  }),
];

// ═════════════════════════════════════════════════════════
// 루틴 (routines)
// ═════════════════════════════════════════════════════════
interface Run {
  id: string;
  routineKey: string;
  trigger: string;
  startedAt: string;
  finishedAt: string | null;
  status: string;
  summary: Record<string, unknown> | null;
  error: string | null;
}
interface RoutineRow {
  key: string;
  label: string;
  desc: string;
  schedule: string;
  defaultSchedule: string;
  scheduleText: string;
  enabled: boolean;
  phase2?: boolean;
  running: boolean;
  last: Run | null;
  next: string | null;
}

interface RDef {
  key: string;
  label: string;
  desc: string;
  schedule: string;
  text: string;
  /** 하루 몇 번 도는지 (실행 기록 간격) */
  everyMin: number;
  enabled?: boolean;
  phase2?: boolean;
  custom?: [string, string];
  sum: (seed: string) => Record<string, unknown>;
  fail: string[];
}
const nStores = () => OPEN_STORES.length;
const RDEFS: RDef[] = [
  { key: 'pos.realtime', label: 'POS 실시간 매출', desc: '오늘 매출을 20분마다 가져온다 (대시보드 실시간 카드)', schedule: '*/20 8-23 * * *', text: '08~23시 20분마다', everyMin: 20, sum: (s) => ({ jobs: nStores(), date: ymd(), checked: nStores() - (rand(s) < 0.2 ? 1 : 0) }), fail: ['키움 POS 응답 없음 (timeout 30s)'] },
  { key: 'pos.daily', label: 'POS 일매출 수집', desc: '어제 매출을 오케이포스 · 키움에서 가져온다. 06시에 전 매장, 09시에 빠진 매장만 다시. 최근 7일 중 빠진 날도 같이 채운다. 휴무일은 건너뛴다', schedule: '0 6,9 * * *', text: '매일 06:00 · 09:00', everyMin: 720, sum: (s) => ({ mode: rand(s) < 0.5 ? '전 매장' : '빠진 매장만', jobs: rand(s) < 0.5 ? nStores() : rint(s, 1, 3), date: ymd(-1) }), fail: ['오케이포스 로그인 실패: 대전둔산점 비밀번호 확인 필요'] },
  { key: 'pos.receipts', label: 'POS 영수증 채우기', desc: '최근 1년 중 영수증 집계(단가 분포 · 카드 유형)가 빠진 달을 맥미니 수집기에 맡긴다. 매일 수집은 일매출과 같이 한다', schedule: '0 5 * * 1', text: '매주 월 05:00', everyMin: 10080, sum: (s) => ({ jobs: rint(s, 0, 6) }), fail: [] },
  { key: 'jette.orders', label: '제때 발주 수집', desc: '제때 발주 기록(배송일 3일 전 ~ 3일 뒤)을 읽어 온다. 로그인에 실패한 계정으로는 다시 시도하지 않는다(계정 잠김 방지)', schedule: '*/30 8-18 * * *', text: '08~18시 30분마다', everyMin: 30, sum: (s) => ({ checked: nStores(), jobs: rint(s, 8, 15) }), fail: ['제때 로그인 실패 2곳 (용인기흥점 · 오산세교점) · 다시 시도 안 함'] },
  { key: 'collector.stats', label: '네이버 리뷰 수 · 카카오 친구 수 (맥미니)', desc: '30분마다 매장별 네이버 플레이스 리뷰 수 · 평점과 카카오톡 채널 친구 수를 맥미니 수집기에 맡긴다', schedule: '*/30 8-23 * * *', text: '08~23시 30분마다', everyMin: 30, sum: () => ({ jobs: nStores() }), fail: ['맥미니 수집기가 응답하지 않아요 (마지막 연락 42분 전)'] },
  { key: 'collector.reviews', label: '네이버 리뷰 가져오기 (맥미니)', desc: '하루 세 번 매장별 새 네이버 리뷰를 맥미니 수집기에 맡긴다. 새 리뷰는 AI 댓글 관리 수신함으로 간다', schedule: '0 8,13,20 * * *', text: '매일 08:00 · 13:00 · 20:00', everyMin: 360, sum: (s) => ({ jobs: nStores(), notified: rint(s, 0, 9) }), fail: ['네이버 로그인 캡차 발생 · 맥미니에서 직접 로그인 필요'] },
  { key: 'collector.igComments', label: '인스타 댓글 가져오기 (맥미니)', desc: '공식 토큰이 없을 때, 맥미니에 로그인해 둔 인스타 계정의 최근 게시물 댓글을 하루 4번 가져와 수신함에 넣는다', schedule: '0 10,14,18,21 * * *', text: '매일 10 · 14 · 18 · 21시', everyMin: 240, sum: (s) => ({ checked: 12, notified: rint(s, 0, 5) }), fail: [] },
  { key: 'collector.openub', label: '오픈업 로그인 유지 (맥미니)', desc: '2시간마다 맥미니가 오픈업을 열어 로그인 토큰을 새로 받는다. 풀려 있으면 본사 관리자에게 다시 로그인하라고 알린다 (오픈업 계정은 모든 브랜드 공용)', schedule: '10 */2 * * *', text: '2시간마다 (10분)', everyMin: 120, sum: () => ({ checked: 1 }), fail: ['오픈업 로그인이 풀려 있어요 · 본사 관리자에게 알림'] },
  { key: 'collector.watch', label: '맥미니 수집기 확인', desc: '수집기가 20분 넘게 연락이 없으면 본사 관리자에게 알린다', schedule: '*/15 * * * *', text: '15분마다', everyMin: 15, sum: () => ({ checked: 1, notified: 0 }), fail: [] },
  { key: 'sns.sync', label: '인스타 · 스레드 수집', desc: '팔로워 · 게시물 반응 숫자와 새 댓글을 공식 API 로 가져온다 (1시간마다)', schedule: '0 * * * *', text: '매시 정각', everyMin: 60, sum: (s) => ({ checked: 3, notifications: rint(s, 0, 4) }), fail: ['인스타그램 토큰 만료 (code 190)'] },
  { key: 'sns.followers', label: '인스타 · 스레드 팔로워', desc: '팔로워 · 팔로잉 · 게시물 수만 가볍게 가져온다 (30분마다, 기존 어사이드와 같은 주기)', schedule: '*/30 * * * *', text: '30분마다', everyMin: 30, enabled: false, sum: () => ({ checked: 3 }), fail: [] },
  { key: 'meta.refresh', label: '인스타 · 스레드 토큰 연장', desc: '60일짜리 토큰(인스타 로그인 · 스레드)을 만료 전에 새 토큰으로 바꿔 둔다 (매주 월요일 04시)', schedule: '0 4 * * 1', text: '매주 월 04:00', everyMin: 10080, sum: () => ({ checked: 4, jobs: 2 }), fail: [] },
  { key: 'posts.publish', label: '게시물 올리기', desc: '승인된 게시물을 예약 시각이 되면 인스타 · 스레드에 올린다. 5분마다 계정 5곳씩 나눠 올린다', schedule: '*/5 7-23 * * *', text: '07~23시 5분마다', everyMin: 5, sum: (s) => (rand(s) < 0.8 ? { reason: '올릴 게시물 없음' } : { jobs: 1 }), fail: ['인스타그램 미디어 업로드 실패 (이미지 비율 4:5 초과)'] },
  { key: 'review.analysis', label: 'AI 리뷰 분석', desc: '새 네이버 리뷰를 AI 로 긍정 · 부정 · 아쉬움으로 나누고(하루 150건까지), 일주일 지난 매장 요약(칭찬 · 불만 · 할 일)을 다시 만든다', schedule: '30 6 * * *', text: '매일 06:30', everyMin: 1440, sum: (s) => ({ checked: rint(s, 20, 90), jobs: rint(s, 1, 4) }), fail: ['AI 대기열 응답 없음 (맥미니 Claude 꺼짐)'] },
  { key: 'report.morning', label: '아침 브리핑 알림', desc: '매일 07:30 어제 매출(지난주 같은 요일 대비 · 1위 · 최하) · 새 리뷰와 부정 리뷰 · 답글 안 단 리뷰 · 승인 대기를 본사 앱 푸시로', schedule: '30 7 * * *', text: '매일 07:30', everyMin: 1440, custom: ['0 8 * * *', '매일 08:00'], sum: () => ({ notified: 4 }), fail: [] },
  { key: 'report.evening', label: '오늘 마감 리포트 알림', desc: '매일 21:00 오늘 실시간 매출(POS) · 지난주 같은 요일 대비 · 1위 · 최하 · 오늘 새 리뷰 · 승인 대기를 본사 앱 푸시로', schedule: '0 21 * * *', text: '매일 21:00', everyMin: 1440, sum: () => ({ notified: 4 }), fail: [] },
  { key: 'report.weekly', label: '주간 리포트 알림', desc: '매주 월 10:30 지난주(월~일) 매출 · 그 전 주 대비 · 1위 · 최하 · 10% 넘게 오르내린 매장 · 리뷰를 본사 앱 푸시로', schedule: '30 10 * * 1', text: '매주 월 10:30', everyMin: 10080, sum: () => ({ notified: 4 }), fail: [] },
  { key: 'orders.deadline', label: '발주 마감 임박 알림', desc: '마감 1시간 전(기본 14:00)에 최근 14일 안에 발주한 적 있는 매장 중 오늘 발주가 없는 매장 점주에게 알림. 휴무일 매장은 뺀다. 마감 시각을 바꾸면 일정도 같이 바꾸세요', schedule: '0 14 * * *', text: '매일 14:00', everyMin: 1440, custom: ['30 13 * * *', '매일 13:30'], sum: (s) => ({ checked: nStores(), notified: rint(s, 0, 4) }), fail: [] },
  { key: 'billing.prepare', label: '로열티 청구 준비 알림', desc: '매월 1일, 전월 매출이 확정되면(09:30) 아직 청구하지 않은 가맹점 로열티 합계를 본사 관리자에게 알린다. 발행은 회계 › 로열티 청구에서 본사가 한다', schedule: '30 9 1 * *', text: '매월 1일 09:30', everyMin: 43200, sum: () => ({ checked: 13, notified: 1 }), fail: [] },
  { key: 'billing.overdue', label: '미납 알림', desc: '매일 09:00, 어제 납부 기한이 지난 청구서를 본사 관리자에게 알린다 (점주에게는 보내지 않는다)', schedule: '0 9 * * *', text: '매일 09:00', everyMin: 1440, sum: (s) => ({ checked: 13, notified: rint(s, 0, 2) }), fail: [] },
  { key: 'contract.expiry', label: '가맹계약 만료 알림', desc: '가맹계약 만료 180 · 90 · 30 · 7일 전과 당일에 본사 관리자에게 알린다 (갱신 통지 기간: 만료 180~90일 전)', schedule: '0 9 * * *', text: '매일 09:00', everyMin: 1440, sum: (s) => ({ checked: 13, notified: rand(s) < 0.15 ? 1 : 0 }), fail: [] },
  { key: 'settle.owner', label: '점주 정산 리포트', desc: '매월 3일 점주 앱 정산 탭에 전월 매출 · 로열티 · 물류 대금 정산서를 만든다', schedule: '0 10 3 * *', text: '매월 3일 10:00', everyMin: 43200, phase2: true, enabled: false, sum: () => ({ jobs: 13 }), fail: [] },
  { key: 'kakao.alimtalk', label: '알림톡 발송', desc: '승인된 알림톡(발주 마감 · 동의 요청 · 청구 안내)을 솔라피로 보낸다', schedule: '*/10 8-21 * * *', text: '08~21시 10분마다', everyMin: 10, phase2: true, enabled: false, sum: () => ({ jobs: 0 }), fail: [] },
  { key: 'housekeeping.cleanup', label: '오래된 기록 정리', desc: '끝난 작업 30일, 루틴 실행 기록 90일, 읽은 알림 90일, AI 본사 업무 첨부파일 90일이 지나면 지운다', schedule: '30 3 * * *', text: '매일 03:30', everyMin: 1440, sum: (s) => ({ jobs: rint(s, 120, 900), runs: rint(s + 'r', 300, 1400), notifications: rint(s + 'n', 20, 200) }), fail: [] },
];

// 아주 작은 cron 해석기 (분 시 일 월 요일, KST)
const cronField = (f: string, v: number, min: number) =>
  f.split(',').some((part) => {
    const [range, stepS] = part.split('/');
    const step = Number(stepS ?? 1);
    let lo = min;
    let hi = 99;
    if (range !== '*') {
      const [a, b] = range.split('-').map(Number);
      lo = a;
      hi = b ?? (stepS ? 99 : a);
    }
    return v >= lo && v <= hi && (v - lo) % step === 0;
  });
const cronHit = (expr: string, t: number) => {
  const [mi, h, dom, mon, dow] = expr.trim().split(/\s+/);
  const d = new Date(t + 9 * 3_600_000);
  return cronField(mi, d.getUTCMinutes(), 0) && cronField(h, d.getUTCHours(), 0) && cronField(dom, d.getUTCDate(), 1) && cronField(mon, d.getUTCMonth() + 1, 1) && cronField(dow, d.getUTCDay(), 0);
};
/** 지금 이전 실행 시각들 (최근 것부터) */
function prevSlots(expr: string, count: number): number[] {
  const out: number[] = [];
  let t = Math.floor(Date.now() / 60_000) * 60_000;
  for (let i = 0; i < 70 * 1440 && out.length < count; i++, t -= 60_000) if (cronHit(expr, t)) out.push(t);
  return out;
}
/** 다음 실행 시각 (KST 'YYYY-MM-DDTHH:mm') */
function nextSlot(expr: string): string | null {
  let t = Math.floor(Date.now() / 60_000) * 60_000 + 60_000;
  for (let i = 0; i < 40 * 1440; i++, t += 60_000) if (cronHit(expr, t)) return new Date(t + 9 * 3_600_000).toISOString().slice(0, 16);
  return null;
}

/** 실패 · 일부 실패 · 진행 중이 섞인 실행 기록 */
function runsOf(d: RDef, count: number): Run[] {
  const slots = prevSlots(d.custom?.[0] ?? d.schedule, count);
  return slots.map((t, i) => {
    const seed = `${d.key}#${i}`;
    const r = rand(seed);
    const running = i === 0 && (d.key === 'jette.orders' || d.key === 'collector.reviews');
    let status = running ? 'running' : 'ok';
    if (!running) {
      if (d.fail.length && (r < 0.15 || (i === 0 && (d.key === 'collector.openub' || d.key === 'sns.sync')))) status = 'failed';
      else if (d.fail.length && r < 0.27) status = 'partial';
      else if (r > 0.9 || (d.key === 'posts.publish' && r < 0.8)) status = 'skipped';
    }
    const sum = d.sum(seed);
    const manual = rand(seed + 't') < 0.08;
    const start = t + (manual ? rint(seed + 'mn', 3, 9) * 60_000 : 0) + rint(seed + 'j', 0, 40) * 1000;
    return {
      id: `run-${d.key}-${i}`,
      routineKey: d.key,
      trigger: manual ? 'manual' : 'schedule',
      startedAt: new Date(start).toISOString(),
      finishedAt: running ? null : new Date(start + rint(seed + 'dur', 4, 180) * 1000).toISOString(),
      status,
      summary: status === 'skipped' ? { reason: (sum.reason as string) ?? '할 일 없음' } : sum,
      error: status === 'failed' ? pick(seed + 'e', d.fail) : status === 'partial' ? `${pick(seed + 'e', d.fail)} · 나머지는 성공` : null,
    };
  });
}

function routineRow(d: RDef): RoutineRow {
  const enabled = d.enabled ?? true;
  const last = enabled || d.key === 'sns.followers' ? runsOf(d, 1)[0] : null;
  return {
    key: d.key,
    label: d.label,
    desc: d.desc,
    schedule: d.custom?.[0] ?? d.schedule,
    defaultSchedule: d.schedule,
    scheduleText: d.custom?.[1] ?? d.text,
    enabled,
    phase2: d.phase2,
    running: last?.status === 'running',
    last: last ? (last.status === 'running' ? { ...runsOf(d, 2)[1] } : last) : null,
    next: enabled ? nextSlot(d.custom?.[0] ?? d.schedule) : null,
  };
}

function allRuns(key: string | null, limit: number): Run[] {
  const defs = RDEFS.filter((d) => (key ? d.key === key : (d.enabled ?? true)));
  const runs = defs.flatMap((d) => runsOf(d, key ? limit : d.everyMin <= 30 ? 5 : d.everyMin <= 360 ? 5 : 3));
  return runs.sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1)).slice(0, limit);
}

const routineRoutes: Route[] = [
  get('routines', () => RDEFS.map(routineRow)),
  get('routines/runs', (ctx) => allRuns(ctx.query.get('key'), Number(ctx.query.get('limit') ?? 80) || 80)),
  patch('routines/:key', (ctx) => {
    const d = RDEFS.find((x) => x.key === ctx.params.key) ?? RDEFS[0];
    const b = (ctx.body ?? {}) as { enabled?: boolean; schedule?: string | null };
    const row = routineRow(d);
    const schedule = b.schedule === null ? d.schedule : (b.schedule ?? row.schedule);
    const enabled = b.enabled ?? row.enabled;
    return { ...row, enabled, schedule, scheduleText: schedule === d.schedule ? d.text : schedule === row.schedule ? row.scheduleText : `사용자 일정 (${schedule})`, next: enabled ? nextSlot(schedule) : null };
  }),
  post('routines/:key/run', (ctx) => {
    const d = RDEFS.find((x) => x.key === ctx.params.key) ?? RDEFS[0];
    return { status: 'ok', error: null, summary: d.sum(`${d.key}#manual`) };
  }),
];

export const routes: Route[] = [...inspectionRoutes, ...noticeRoutes, ...leadRoutes, ...contractRoutes, ...approvalRoutes, ...routineRoutes];

// ── 가맹계약서 · 정보공개서 확인서 원문 (admin/src/app/(console)/contract/templates.ts 그대로) ──
const TPL_FRANCHISE = "안성깍뚜기 가맹계약서\n주식회사 푸름에프엔비\n\n점포명: 안성깍뚜기 {{점포명}}\n가맹점 사장님명: {{가맹점 사장님명}}\n계약체결일: {{계약체결일}}\n계약 형태: {{계약 형태}}  (신규 / 양수도 / 명의변경)\n\n본 계약서는 열람, 계약체결, 법원제출 등의 용도 외 무단복제, 제3자에 대한 유출 및 공개가 금지되며 이를 위반할 경우 민·형사상의 책임을 부담 하여야 함\n위 내용에 동의함  [[서명:을]]\n\n가맹본부 주식회사 푸름에프엔비(이하 “갑”이라 한다)와 가맹점사업자(이하 “을”이라 한다)는 본 가맹계약서에 명시된 각 조항을 면밀히 검토한 후 상호 신뢰와 신의성실의 원칙에 입각하여, 다음과 같이 “안성깍뚜기” 가맹계약(이하 “본 계약”이라 한다)을 체결한다.\n-전문-\n1. “갑”의 상호, 상표, 공급품 일체 및 그 가맹점 조직은 “갑”의 상당한 시간과 비용 및 기술, 용역을 투자하여 고유하고 독창적인 기술 및 노하우로 개발한 것이다.\n2. “갑”은 안성깍뚜기라는 상호·상표 등으로 표시되는 공급품과 서비스의 판매를 위한 경영 및 영업활동의 방법과 교육, 지원 등에 관한 표준적이고, 독특하며, 통일적인 시스템을 구축하였다.\n3. “갑”은 안성깍뚜기라는 상호·상표 등과 관련된 모든 권리·이익 및 이와 관련된 파생적 상표나 노하우 등에 대하여 독점적·배타적 권리를 가진다.\n4. “갑”은 가맹사업의 통일성 및 “갑”의 명성유지를 위하여 서비스와 영업의 품질에 대한 고도의 통일성과 기준을 유지한다. 이로부터 형성된 명성과 신뢰를 유지하기 위하여 “을”에게 적절한 경영지도와 통제를 할 수 있고 “을”은 이를 인정하고 수용하여야 한다.\n5. “갑”과 “을”은 각자 독립된 사업체이며 “을”은 “갑”과 체결한 약정상에 명시적으로 부여 받은 권한 범위 내에서만 권리를 가진다.\n6. “갑”은 안성깍뚜기 가맹사업의 개요 및 그 계약 내용의 요점을 “을”에게 충분히 설명했고, “을”은 동 정보를 충분히 설명 받았다.\n7. “을”은 “갑”의 가맹점으로 참여함으로써 “갑”의 경영이념에 적극 동참하고 “갑”의 경영방침과 영업 지도를 성실히 이행함으로써 “갑”과 “을”의 경영목표 달성과 상호이익 증진을 통한 지속적인 관계를 유지・발전시키기로 한다.\n위 내용에 동의함  [[서명:을]]\n\n【제 1장 총칙】\n제1조 (목적) 본 계약은 “을”이 “갑”의 안성깍뚜기 가맹사업(이하 “가맹사업”이라 한다)에 가맹점으로 참여하여 안성깍뚜기 가맹점시스템에 의한 가맹사업을 영위하기 위하여 필요한 제반 사항을 규정하며, 상호신뢰와 협조로 이를 성실히 수행하고 공동의 발전에 이바지함을 목적으로 한다.\n제2조 (용어의 정의)\n① “가맹계약”이라 함은 “갑”이 “을”로 하여금 본 계약에 따라 영업표지를 사용하고 “갑”이 지정하는 품질 기준과 기타 영업방식에 의하여 영업할 것을 허락하고 아울러 “을”의 영업과 관련하여 일정한 통제 및 지원을 할 것을 약정하며, “을”은 영업표지의 사용허가와 영업상 지원 및 교육에 대한 대가로 가맹금을 지급할 것을 약정하는 계약을 말한다.\n② “가맹본부”라 함은 가맹사업과 관련하여 “을”에게 가맹점운영권을 부여하는 자 “갑”을 말한다.\n③ “가맹점사업자”라 함은 가맹사업과 관련하여 “갑”으로부터 가맹점운영권을 부여 받은 자 “을”을 말한다.\n④ “가맹점운영권”이라 함은 “갑”이 본 계약에 의하여 “을”에게 안성깍뚜기 가맹점을 운영하도록 부여하는 권리로서 그 범위에 관해서는 개별조항에서 구체적으로 정한다.\n⑤ “협력업체”라 함은 가맹사업의 통일성을 유지하기 위하여 인테리어, 물류 등에 대하여 “갑”이 지정하여 “갑”을 대행해 “을”과 거래하는 업체를 말한다.\n⑥ “공급품”이라 함은 “갑”이 안성깍뚜기 가맹사업의 목적상 제조, 구입 또는 알선하여 “을”에게 공급하는 일체의 품목을 말한다.\n⑦ “메뉴”라 함은 “을”의 가맹점에서 판매되는 모든 품목을 말한다.\n⑧ “인테리어 등”이라 함은 가맹점의 내부 및 외부의 장식을 말하며 이는 “갑”이 제공하는 인테리어 도면을 기준으로 한 시설물을 포함한다.\n⑨ “기기 및 집기”라 함은 가맹점 운영에 필요한 설비기기 및 집기를 말한다.\n⑩ “구입강제품목”이라 함은 가맹사업의 통일성 유지를 위하여 “갑” 또는 “갑”이 지정한 구입처로부터 공급받아야 하는 품목을 말한다.\n⑪ “권유 품목(권장 품목)”이라 함은 가맹사업의 통일성 유지를 위하여 가맹점에서 “갑”이 지정한 품질 기준에 따라 사용하는 초도물품·원부자재, 간판, 기기, 집기 등의 내역 중 구입강제품목을 제외한 나머지 품목으로 “갑” 또는 “갑”이 지정한 구입처로부터 구입하지 않아도 되는 품목을 말한다. 이 경우 반드시 “갑”의 사전 품질검사 승인을 얻어야 한다.\n⑫ “영업비밀”이라 함은 공공연히 알려져 있지 아니하고 독립된 경제적 가치를 가지는 것으로서, 가맹본부의 상당한 노력에 의하여 비밀로 유지된 생산방법, 판매방법, 그 밖에 영업활동에 유용한 기술상 또는 경영상의 정보를 말한다. 이는 매뉴얼 및 기타 문서, 도면, 구두 등으로 제공된다.\n⑬ “경쟁 관계에 있는 자”라 함은 “갑”의 영업과 동일 또는 유사한 사업을 하는 자를 말한다.\n⑭ “동일업종”이라 함은 정보공개서 상의 경업이 금지되는 업종으로서 쭈꾸미 메뉴를 판매하는 업종을 말한다.\n제3조 (가맹점의 표시 및 계약당사자)\n① 본 계약에 의하여 “을”이 개설하게 되는 가맹점의 표시는 첨부1과 같으며, “을”은 전항의 가맹점의 표시 내용을 임의로 변경하여서는 아니 된다. 다만, 부득이하게 변경이 필요한 경우 변경의 내용 및 그 사유를 기재한 문서와 증빙자료를 첨부하여 서면으로 신청하여 “갑”의 서면 승인을 얻어야 한다. 특히 가맹점의 주소지 변경(가맹점의 이전 등)은 “을”뿐만 아니라 다른 가맹점사업자의 영업지역 및 “갑”의 직영점 영업지역과도 관계있는 중요한 계약사항으로서 사전에 “갑”에게 가맹점 주소지 변경에 대하여 동의를 구하여야 하며, “갑”은 이를 심사 후 승인 여부를 결정할 수 있다.\n② “을”은 본 계약의 가맹점을 본 계약에 따른 목적 외에 다른 목적으로 운영, 사용하여서는 아니되며, “갑”의 서면 동의 없이 온·오프라인 상에서 샵인샵 매장 형태로 운영할 수 없다.\n③ 본 계약상의 계약자와 사업자등록증상의 대표자 및 임차계약서상의 계약자(자가 점포인 경우 소유주)는 동일인이어야 한다. 만약 위 세 계약당사자 중 어느 하나라도 상이한 경우에는 본 계약의 당사자가 변경되는 중대한 건으로 “을”은 사전에 서면으로 신청하여 “갑”의 서면 승인을 얻어야 한다.\n④ “을”은 가맹점을 실제로 운영하는 자이자 본 계약의 당사자로서 계약을 체결하여야 한다. 만일 “을”이 단독으로 가맹점을 운영하지 않고 계약당사자가 아닌 동업자와 함께 운영하거나 “을”이 아닌 제3자가 운영자인 경우 본 계약의 당사자가 변경되는 중대한 건으로 “을”은 사전에 “갑”의 서면 동의를 얻어야 한다.\n제4조 (영업표지)\n① “갑”은 “을”에게 다음의 영업표지를 사용하여 안성깍뚜기 가맹점을 운영할 것을 허락하며 “을”은 이를 사용하기로 한다.\n   · 명칭: 안성깍뚜기00점 (해당 지역명 표기)   · 이미지: 안성깍뚜기 로고\n② 전항의 영업표지뿐 아니라 가맹사업에 관한 모든 지식재산권은 “갑”의 독점적인 권리이고 “을”은 다음 각 호의 범위에서만 이를 사용할 수 있다.\n1. 제3조 제1항의 규정에 의한 가맹점소재지(이하 “가맹점소재지”라 한다)에서 “갑”의 승인을 얻은 영업표지를 “갑”이 지정한 위치의 간판 및 인테리어 시설물(“갑”이 최초 제시한 인테리어 등의 도면에 의한 시설물)에 이용하여 가맹점을 운영할 권리 2. “갑”의 서면동의를 얻어 가맹점소재지에서 “갑”의 영업표지를 판촉 홍보활동 등에 사용할 권리\n③ “을”은 “갑”이 공급하는 공급품 및 기타 시설물 등에 부착된 “갑”의 재산적 가치가 있는 영업표지를 훼손 또는 변경하여서는 아니 되며, 전항 제1호 내지 제2호의 범위 외에 사용하거나 “갑”의 동의 없이 제3자에게 양도할 수 없고, 이를 최선의 상태로 유지하도록 관리할 의무가 있다.\n④ “을”은 자체 사업자 및 법인명의 등 법적인 명칭과 기타 통용되는 명칭에 “갑”이 현재 사용 중이거나 신청 중인 명칭, 또는 변경된 명칭 등을 사용하지 못한다.\n⑤ “갑”은 본조 제2항의 영업표지를 경영적 판단에 의하여 변경할 수 있으며, 이 경우 “을”은 변경되기 전의 영업표지는 사용할 수 없고, 이러한 영업표지가 부착된 제품과 기타 점포설비 등은 “갑”의 요청에 따라 처리하여야 한다. 다만, 이전 영업표지의 철거 및 신규 영업표지의 교체에 소요되는 비용에 대하여 “갑”은 전체 비용의 25%, “을”은 전체 비용의 75%를 부담한다.\n⑥ “갑”이 사용을 허락한 상표권, 특허권 등 지식재산권이 존속기간 만료, 소유권(사용권) 변경, 효력 상실 등의 사유로 더 이상 이를 “을”이 사용할 수 없게 된 경우 “갑”은 이를 대체할 수 있는 수단을 제공하도록 최선을 다하여야 하며, “을”은 변경된 영업표지를 사용하도록 협조하여야 한다.\n제5조 (입지선정 및 영업지역)\n① “갑”은 영업지역을 구분하고 “을”은 자신의 책임 하에 점포의 입지를 선정한다.\n② 전 항의 입지선정과 관련하여 “갑”은 해당지역의 행정구역상의 구분, 시장의 특성, 주요한 근린시설, 업종특성에 따른 매출성향 등을 고려하여 “을”에게 조언을 할 수 있다.\n③ “을”의 입지 선정과 관련하여 “갑”이 조언한 경우라도 최종 의사 결정은 “을”이 하며, 점포의 매출액 및 수익액은 “을”의 관리능력이나 여건의 변화에 의하여 변동될 수 있음과 점포 오픈과 관련된 인허가 사항 및 상가규약 등의 확인은 “을”의 책임임을 확약한다.\n④ “을”의 영업지역의 기준은 다음과 같다.\n1. “을”이 선택한 영업지역에 대하여 가맹점의 중앙을 기준으로 반경 500m를 범위로 지역적 특성 등을 고려하여 표시하고 첨부(첨부2)할 수 있으며 특수상권인 백화점, 쇼핑몰, 마트, 시장, 역사, 지하상가, 공항, 고속도로 휴게소, 대형병원, 관공서, 호텔, 리조트 등은 별도의 영업지역으로 “을”의 영업지역에서 제외한다.\n2. 전 호의 특수상권은 계약체결 당시 존재하는 특수상권을 비롯하여 계약 기간 중에 신설되는 특수상권도 포함되는 것으로 모두 “을”의 영업지역에서 제외한다. 만일 “을”의 매장이 특수상권에 위치하는 경우 “을”의 영업지역은 해당 특수상권 내로 한정한다.\n3. “갑” 및 “갑”의 계열회사는 정당한 사유 없이 계약기간 중 “을”의 영업지역 안에 동일 업종의 가맹점 및 직영점을 설치하지 않는다. 다만, 소비자의 편의를 위하여 가맹점 및 직영점 개설이 필요한 경우 “갑”은 “을”의 동의를 얻어 설치할 수 있다.\n⑤ “갑”은 가맹계약 갱신 시 아래 각 호의 사유가 발생하는 경우에 한하여 “을”과 합의를 거쳐 기존 영업지역을 합리적으로 조정할 수 있다.\n1. 재건축재개발, 신도시 건설 등 대규모개발로 인하여 상권의 급격한 변동이 발생하는 경우\n2. 해당 상권의 거주인구 또는 유동인구가 현저히 변동되는 경우\n3. 소비자의 기호변화 등으로 인하여 해당 상품·용역에 대한 수요가 현저히 변동되는 경우\n4. 동항 제1호 내지 제3호의 사유에 준하는 사유로 인하여 영업지역을 그대로 유지하는 것이 현저히 불합리하다고 인정되는 경우\n⑥ 본 조 제1항 내지 제5항의 규정은 “갑”의 안성깍뚜기와 사업형태가 동일한 동일업종 외의 다른 브랜드에는 적용하지 아니한다.\n⑦ “을”의 점포가 특수상권에 입점하는 경우 해당 특수상권과의 입점계약에 따른 MD개편(상품교체, 매장이전 등)으로 인한 매장 위치 변경, 퇴점 조치 등은 “갑”이 통제할 수 없는 부분으로 “을”은 이를 이유로 “갑”에게 투자비 회수 등에 대한 책임을 물을 수 없다. 다만 “갑”은 “을”을 배려하여 2개월 간 “을”이 자신의 책임으로 다른 점포를 구할 수 있는 기회를 줄 수 있으며, 해당 기간은 잔여 계약기간에 산입하지 않기로 한다.\n⑧ “을”은 본 조 제4항에 따른 영업지역을 준수하며, 영업지역을 벗어나 다른 가맹점의 영업지역을 침범하지 아니한다. “을”이 자신의 영업지역을 벗어나 다른 가맹점사업자의 영업지역에 속한 고객에게 영업활동을 하는 경우 “갑”은 다음 각 호의 어느 하나의 조치를 취하여 가맹점사업자 상호간의 이해관계를 합리적으로 조정할 수 있다.\n1. “갑”이 두 가맹점사업자 간의 보상금 지불에 대한 중재안을 제시\n2. 영업지역을 침해받은 가맹점사업자의 영업지역 조정 요구가 있는 경우 매출액 현황 조사 등 필요한 조치 수행\n3. “을”이 다른 가맹점사업자의 영업지역을 반복적으로 침해하여 다른 가맹점사업자의 영업과 “갑”의 가맹사업 경영에 심각한 손해를 가한 경우 “을”에게 행위의 시정을 요구하고 손해배상 청구\n제6조 (계약기간과 갱신)\n① “본 계약”은 계약체결일로부터 효력이 발생하며 3년간 유효하며 갱신하는 경우에는 계약만료 전 갱신가맹비 금삼백삼십만원(\\3,300,000, 부가세 포함)을 입금하여야 3년으로 계약기간이 연장됩니다.\n② “갑”은 “을”의 가맹사업거래의 공정화에 관한 법률상의 계약 갱신 요청에 대하여 다음 각 호의 경우 그 갱신을 거절할 수 있다.\n1. “을”이 “갑” 또는 협력업체에 지급하여야 할 미지급 채무의 이행을 완료하지 아니한 경우\n2. “을”이 다른 가맹점사업자에게 통상적으로 적용되는 계약조건이나 영업방침을 수락하지 아니한 경우\n3. 가맹사업의 유지를 위하여 필요하다고 인정되는 것으로서 다음 각 목의 어느 하나에 해당하는 “갑”의 중요한 영업방침을 “을”이 지키지 아니한 경우\n가. 가맹점의 운영에 필요한 점포·설비의 확보나 법령상 필요한 자격·면허·허가의 취득에 관한 사항\n나. 판매하는 상품이나 용역의 품질을 유지하기 위하여 필요한 제조공법 또는 서비스기법의 준수에 관한 사항\n다. “갑”의 가맹사업 경영에 필수적인 지식재산권의 보호에 관한 사항\n라. “갑”이 “을”에게 정기적으로 실시하는 교육ㆍ훈련의 준수에 관한 사항. 다만, 교육ㆍ훈련 비용이 같은 업종의 다른 가맹본부가 통상적으로 요구하는 비용보다 뚜렷하게 높은 경우는 제외한다.\n③ “갑”이 전항에 따른 갱신 요구를 거절하는 경우에는 그 요구를 받은 날부터 15일 이내에 “을”에게 거절 사유를 적어 서면으로 통지한다.\n④ “갑”이 전항에 따른 거절 통지를 하지 아니하거나 가맹계약기간 만료 전 180일부터 90일까지 사이에 “을”에게 조건의 변경에 대한 통지나 가맹계약을 갱신하지 아니한다는 사실의 통지를 서면으로 하지 아니하는 경우에는 계약 만료 전의 본 계약과 같은 조건으로 3년간 다시 가맹계약을 체결한 것으로 본다. 다만, “을”이 계약이 만료되는 날부터 60일 전까지 이의를 제기하거나 “갑” 또는 “을”에게 천재지변이나 다음 각 호의 어느 하나에 해당하는 부득이한 사유가 있는 경우에는 그러하지 아니하다.\n1. “갑”이나 “을”에게 파산 신청이 있거나 강제집행절차 또는 회생절차가 개시된 경우\n2. “갑”이나 “을”이 발행한 어음·수표가 부도 등으로 지급 거절된 경우\n3. “을”에게 중대한 일신상의 사유 등이 발생하여 더 이상 가맹사업을 경영할 수 없게 된 경우\n제7조 (계약당사자의 독립)\n① “갑”과 “을”은 각기 독립된 사업자이고, “을”은 “갑”의 대리인 혹은 사용인이 아니며 “을”은 “갑”을 대리하는 어떠한 권한도 없다.\n② “을”은 자신의 책임과 부담으로 가맹점을 운영하고, “갑”의 귀책사유를 제외한 고객과의 분쟁 등에 대해서는 “을”이 자신의 책임과 부담으로 해결하여야 한다.\n③ “을”은 스스로 직원을 고용하고 해고하는 권한을 갖는 것은 물론, 고용주로서 직원에 대한 일체의 책임을 진다. “갑”은 “을”의 노동관계 및 그 직원에 대해서 어떠한 책임도 없다.\n④ “을”은 본 가맹점 운영에 관하여 독립적으로 현황조사 및 분석을 한 바 있고, 점포운영의 위험부담 여부, 이윤발생의 여부 및 매출액 등에 대하여 명시적 혹은 묵시적으로 “갑”으로부터 어떠한 보장을 받은 사실이 없음을 확약한다.\n위 내용에 동의함  [[서명:을]]\n\n【제 2장 개점준비】\n제8조 (초기 가맹금)\n① “을”은 “갑”에게 최초 가맹계약 당시 정보공개서의 기준에 따라 가맹금으로 금이천오백삼십만원(가입비: \\22,000,000), 교육비: \\3,300,000)(부가세포함))을 지급하여야 한다.\n② 전항의 가맹금은 가맹점 개점을 위한 제반 비용으로서 가맹점 개점 이후 반환 되지 않는다. 이때 “을”의 일방적인 변심에 의하여 개점 전 해약을 요청할 경우 “갑”은 “을”에게 지급 받은 금액 중 반환 하여야 할 금액에 대해서는 다음 위약금 규정에 따라 상계처리 후 반환 하며, 부족분에 대하여는 해약 후 즉시 “갑”에게 지급하여야 한다.\n   [해약 요청 일자별 위약금]\n   · 계약 체결 또는 금전 지급 후 24시간 이내: 정보공개서상의 예치대상금액의 10%\n   · 계약 체결 또는 금전 지급 후 24시간 이후 10일 이내: 정보공개서상의 예치대상금액의 30%\n   · 계약 체결 후 10일 이후 가맹점 오픈 이전: 정보공개서상의 예치대상금액의 60%\n③ “을”은 본 계약상의 이행의무 및 채무 또는 손해배상액의 지급을 담보하기 위하여 계약체결 당시 정보공개서 또는 “갑”이 제시한 기준에 따라 계약이행보증금으로 금이백만원(\\2,000,000)을 “갑”에게 지급하여야 한다.\n④ 전 항의 계약이행 보증금은 계약이 기간만료 또는 해지로 종료된 때에는 “갑”은 계약 종료일로부터 1개월 이내에 계약이행보증금으로 잔존 채무 및 손해배상액을 정산하여 잔액을 상환한다.\n제9조(초기 가맹금의 예치)\n① “을”은 본 계약에 의한 안성깍뚜기 가맹사업을 영위하기 위하여 \"갑\"이 지정한 금융기관에 최초 가맹금을 예치하여야 한다. 단, “갑”이 가맹점사업자피해보상보험에 가입되어 있는 경우에는 동 금액을 “갑”에게 직접 지급하여야 한다.\n② \"을\"이 전항에 따른 최초 가맹금을 본 계약 체결 후 1일 이내에 갑이 지정한 금융기관에 예치하지 않는 경우 본 계약은 무효로 한다. 다만, 불가피한 경우 \"갑\"의 동의를 얻어 기일을 연장할 수 있다.\n③ 다음 각 호의 어느 하나에 해당하는 경우 예치된 최초 가맹금은 “갑”에게 귀속된다.\n1. “을”이 영업을 개시한 경우\n2. 가맹계약 체결일부터 2개월이 경과한 경우. 다만, 2개월이 경과하기 전에 “을”이 다음 각목의 경우 중 어느 하나에 해당하는 조치를 취한 사실을 예치기관의 장에게 서면으로 통보한 경우에는 그러하지 아니하다.\n가. “을”이 예치가맹금을 반환받기 위하여 소를 제기한 경우\n나. “을”이 예치가맹금을 반환받기 위하여 알선, 조정, 중재 등을 신청한 경우\n다. “을”이 가맹사업거래의 공정화에 관한 법률 제10조의 위반을 이유로 “갑”을 공정거래위원회에 신고한 경우\n④ “갑”이 예치기관에 예치가맹금의 지급을 요청하는 경우 “을”은 영업을 시작하였다는 사실을 증명하는 서류 또는 확인서를 “갑”에게 제출하여야 한다.\n제10조 (개점 전 교육·훈련)\n① “을”(위탁·대리경영인을 포함한다)은 안성깍뚜기 가맹점으로서 효율적인 가맹점운영을 위하여 “갑”이 정한 개점 전 교육·훈련 프로그램을 수료 하여야 한다.\n② 개점 전 교육·훈련은 정보공개서 또는 별도의 매뉴얼의 교육·훈련 프로그램의 일정에 따라 진행되며 “을”은 기본인원(1인)에 대하여 개점 전 교육·훈련을 수료 하도록 하여야 하고, 미 수료 시 “갑”은 가맹점의 개점을 불허 할 수 있다.\n③ “을”은 개점 전 교육·훈련에 대하여 기본인원(1인) 이외에 추가인원의 교육을 원할 경우 “갑”과 협의하여 추가교육비를 지불하여야 한다.\n④ “갑”은 개점 전 교육·훈련 종료 시 교육대상자들의 교육수료 결과를 판단하기 위해서 개점에 필요한 최소한의 평가를 실시하며 평가 기준에 미치지 못할 경우 추가 교육을 실시할 수 있다.\n⑤ 개점 전 교육·훈련은 정보공개서 또는 별도의 매뉴얼에 기재된 교육프로그램에 따라 실시된다. 다만, 사정에 따라 교육프로그램의 내용 등이 변경될 수 있다.\n⑥ 개점 전 교육·훈련시 출장비(숙박비, 교통비 등) 실비가 발생하는 경우 추가 비용이 발생할 수 있으며 “갑”은 출장비 내역을 “을”에게 제공하고, “을”은 해당 출장비를 “갑”에게 지급하여야 한다. 단, “갑”의 출장비 내역이 합리적이지 않다고 판단하는 경우에는 내역 및 금액에 대하여 양 당사자는 협의할 수 있으며, 이 외의 경우에는 출장비 내역을 “을”이 수령한 날로부터 5일 이내에 출장비 실비를 “갑”에게 지급하여야 한다.\n제11조 (가맹점의 설비)\n① “을”은 가맹점 개점일 전까지 가맹사업 전체의 통일성과 독창성을 유지할 수 있도록 “갑”이 정보공개서 등을 통하여 제시하는 기준에 따라 “갑”의 실사와 검토를 통하여 인테리어 등의 설비 및 간판 설치, 주방기기 및 집기 구입, 기타물품 구입 등(이하 “가맹점의 설비”라 한다)을 자신의 비용으로 완료하여야 하며 그 상태를 계약 기간 동안 유지하여야 한다.\n② “을”은 가맹점의 설비 중 권유 부분에 대하여 “갑”이 정한 사양에 따라 직접 또는 “갑” 및 “갑”이 지정한 업체를 통하여 가맹점의 설비를 할 수 있다.\n③ “을”은 가맹점의 설비비용을 본 계약 외 별도 계약으로 체결하여 정해진 기일 내에 “갑” 또는 “갑”이 지정한 자에게 지급한다. 대금이 미납 또는 체불되는 경우 완불시점까지 개점이 보류되며, 이로 인한 공사 지연, 개점 지연 등으로 인해 발생하는 모든 비용은 “을”이 부담한다.\n④ “을”은 가맹점의 인테리어와 간판 및 사인물에 대하여 직접 업체를 선정하여 설치할 경우 3.3㎡ 당 금이십이만원(\\220,000)의 검수비를 “갑”에게 지급하여야 하며, 매장 면적의 증감에 따라 검수비는 변동이 있을 수 있다. “갑”은 검수시 인테리어와 간판 및 사인물에 “갑”이 사용을 허락한 로고 등 이미지의 규격, 재질 검수 및 인테리어와 간판 및 사인물이 브랜드의 통일성에 따라 적정한 품질로 완성되었느냐 등을 검수하며 인테리어와 간판 및 사인물의 내용물이나 하자에 대한 검수를 하지 않는다. 인테리어와 간판 및 사인물의 하자에 대한 책임은 “을”이 선정하여 설치한 업체에 있다.\n제12조 (개점 홍보·판촉)\n① “을”은 가맹점 개점 시 “갑”에게 홍보·판촉물 제작 및 홍보행사 또는 마케팅 활동을 요청할 수 있으며 이 때에 비용은 “을”이 부담한다. 본 조항에 따른 개점 홍보·판촉은 “을” 가맹점에 대한 독자적 광고·판촉 활동으로 “갑”이 비용을 부담하거나 다른 가맹점사업자의 동의를 얻을 필요가 없다.\n② “을”에게 가맹점 개점을 홍보하는 효율적인 방법이 있는 경우 “을”은 “갑”에게 그 방법을 제시하고 상호 협의하여 홍보·판촉 방법을 실행할 수 있다.\n제13조 (초도 물품·원부자재의 주문)\n① “을”은 가맹점의 개점과 고객들의 수요 충족을 위하여 “갑”이 지정하는 가맹점 크기별 초도 물품·원부자재를 개점 전까지 매장에 구비 완료하여야 한다.\n② “갑”은 가맹사업을 경영하는데 필수적이며, 다른 사업자로부터 구매할 경우 가맹본부의 상표권을 보호하고 상품 또는 용역의 동일성을 유지하기 어려운 품목(이하 구입강제품목)을 반드시 “갑” 또는 지정된 사업자로부터 구입하도록 할 수 있으며 구체적인 내역은 [첨부 3]과 같다.\n③ 초도물품·원부자재 중 권유 품목(권장 품목)의 경우 “갑” 또는 “갑”이 지정한 “협력업체” 에게 구입을 의뢰하거나 직접 구입할 수 있다. 다만, 권유 품목(권장 품목)일지라도 반드시 “갑”이 제시한 품질기준을 준수하여 “갑”의 사전 승인을 얻어야 한다.\n제14조 (인·허가)\n① 가맹점설비 관련 또는 본 계약에 따른 가맹점 운영을 위한 사업자등록증, 영업허가증, 건강진단(보건증), 소방설비 등 개업 시 필요한 증명서 등의 제반 인·허가는 영업개시일 전까지 “을”의 책임과 비용으로 취득하거나 필요에 따라 갱신한 후 “갑”에게 통보하여야 한다.\n② 전항의 의무를 해태하여 발생되는 일체의 민·형사상 책임은 “을”에게 있다.\n제15조 (개점점검 및 승인)\n① “을”은 점포의 설비와 재고 등에 관하여 “갑”이 정한 기준과 사양을 준수하고 개업에 앞서 “갑”으로부터 시설공사의 완전성과 가맹사업의 이미지 통일성을 준수하는지에 대하여 점검을 완료하여 “갑”에게 보고하여야 하며 “갑”의 개점 승인을 받아야 한다.\n② “갑”은 다음 각 호의 1에 해당하는 경우 개점 승인을 거부하거나 보류할 수 있다.\n1. “갑” 또는 “갑”이 지정하는 공급자에 대하여 정보공개서 등 문서에 정해진 초도 물품·원부자재와 기타 설비·기기의 공급 주문을 완료하지 않은 경우\n2. “을”의 가맹점에 적정 매장근무자가 채용되지 않아 정상운영이 어렵다고 판단될 경우\n3. “을”이 제8조 내지 제14조의 이행을 완전하게 완료하지 못한 경우\n4. “을”이 “갑” 또는 협력업체에게 지급할 금전의 입금을 완납하지 아니한 경우\n5. 그 밖의 “을”의 귀책사유에 의하여 개점이 연기 되는 경우\n③ “을”은 본 계약을 체결한 날로부터 4개월 이내에 가맹점의 개점을 완료하여야 하며, “을”이 전항의 각 호의 1에 해당하여 개점이 지연될 경우 이로 인하여 발생한 손해와 책임은 전적으로 “을”에게 있다. “을”이 본 계약을 체결한 날로부터 4개월 이내에 가맹점을 개점하지 않는 경우 이를 “을”의 일방적인 변심에 의한 계약해지로 보고 “을”은 본 계약 제8조 제2항에 따른 위약금을 “갑”에게 지급하여야 하며, 계약은 즉시 해지된다. “갑”은 “을”로부터 수령한 초기 가맹금을 반환하지 아니한다.\n④ “갑”은 “을”에게 본조 제2항 제1호 내지 제5호의 결격사유가 없는 경우 개점승인을 한다.\n위 내용에 동의함  [[서명:을]]\n\n【제3장 영업활동의 조건】\n제16조 (로열티의 납입)\n① “을”은 “갑”에게 월 매출액의 2.2%(부가세포함)의 월 로열티를 매월 5일까지 “갑”이 지정한 계좌로 납부하여야 한다.\n② 전항의 규정에 의한 로열티는 그 금전이 지급된 전달의 1일부터 말일까지에 대한 상호·상표사용료 및 경영지원에 대한 대가이다.\n③ “갑”은 “을”의 로열티 등의 대금 납부를 위하여 CMS 자동이체 계약 체결을 요구할 수 있으며 “을”은 CMS 자동이체 계약 체결을 완료한 후 이를 증빙하는 서류를 “갑”에게 제출하여야 한다.\n④ “갑”은 로열티 납입과 관련하여 “을”의 월 매출액의 확인이 필요한 경우 관련한 자료(세부 매출내역, POS 자료, 부가가치세증명원 등)를 요구할 수 있다. 만일 “을”이 자료의 제공을 소홀히 하거나 자료의 검수가 필요한 경우 “을”은 “갑”에게 “을”의 매출액을 확인할 수 있는 POS, 전산 프로그램 등의 접속 권한을 주어야 한다.\n⑤ “을”은 “갑” 또는 “갑”이 지정한 자로부터 물품 등을 주문하는 경우 발주 시 대금의 지급을 완료하여야 한다. 단, \"갑“이 별도의 대금 지급일을 지정하는 경우에는 그에 따른다.\n⑥ “갑”은 “을”이 물품 대금의 지급을 완료하지 아니하거나 “갑”에게 지급하여야 하는 대금의 미수금이 있는 경우 “을”의 주문에 대한 배송을 거부할 수 있다.\n⑦ “을”이 “갑” 또는 “갑”이 지정한 자를 통하여 가맹점에 필요한 설비·기기, 물품 등을 구입하는 경우 “을”이 구입하는 구입 가격에는 “갑” 또는 “갑”의 특수관계인이 수취하는 이익이 있을 수 있으며 이는 로열티와 별도로 “갑”이 본 가맹사업을 통하여 수취하는 이익임을 확인한다.\n⑧ 본 계약기간 내에 계약이 해지된 경우, 잔여 영업일에 대한 로열티 및 미납된 물품 대금은 계약이행보증금 정산을 통해 청구하기로 한다.\n제17조 (개점 이후 교육 및 훈련)\n① 개점 이후 교육의 종류는 수시교육, 특별교육, 재교육으로 구분한다.\n② 수시교육은 신메뉴 개발 등 “갑”이 경영상의 필요에 따라 “갑”이 지정하는 장소에서 실시하며, 이에 관한 비용은 1인 1일 기준 금일십일만원(₩110,000)으로 “을”이 부담하며, 이를 초과할 시 산출근거 및 세부내역을 “을”에게 서면으로 통지한다.\n③ 특별교육은 “을”이 가맹점 운영 중에 필요시 “갑”에게 요청하는 교육훈련을 말하며, “을”은 “갑”에게 특별교육 및 훈련요원의 파견을 요청할 수 있으며, 교육비용은 1인 1일 기준 금일십일만원(₩110,000)으로 “을”이 부담한다.\n④ 재교육훈련은 “갑”이 “을”의 가맹점 운영 및 근무자들의 교육상태가 미흡하여 가맹점으로서의 자격이 부족하다고 판단될 시 이수 받도록 하는 교육훈련을 말하며, “갑”은 재교육훈련을 지시할 수 있다. 재교육훈련 시 비용은 1인 1일 기준 금일십일만원(₩110,000)으로 “을”이 부담한다.\n⑤ “갑”이 실시하는 교육과정을 이수하지 아니한 자는, 가맹사업의 통일성과 가맹사업의 원만한 진행을 위하여, 가맹점의 관리자로 근무할 수 없다.\n⑥ 개점 이후 교육·훈련시 출장비(숙박비, 교통비 등) 실비가 발생하는 경우 추가 비용이 발생할 수 있으며 “갑”은 출장비 내역을 “을”에게 제공하고, “을”은 해당 출장비를 “갑”에게 지급하여야 한다. 단, “갑”의 출장비 내역이 합리적이지 않다고 판단하는 경우에는 내역 및 금액에 대하여 양 당사자는 협의할 수 있으며, 이 외의 경우에는 출장비 내역을 “을”이 수령한 날로부터 5일 이내에 출장비 실비를 “갑”에게 지급하여야 한다.\n제18조 (비밀유지 의무)\n① “갑”은 “을”에게 영업에 필요한 각종 정보 및 자료들을 제공할 수 있으며, “을”은 “갑”이 제공한 영업비밀을 계약기간이나 계약종료 후에도 제3자에게 어떠한 목적으로도 누설하여서는 아니 된다. 또한 “을” 은 온·오프라인에 본 계약과 관련한 내용 및 계약 조건, 가맹점 운영과 관련한 매뉴얼, 영업 지침, “갑” 의 공지사항, 원·부자재의 정보, 협력업체 정보 등에 대하여 비밀을 유지하여야 하며 비밀을 유지하여야 하는 영업비밀의 대상은 본 조항에 나열한 것에 한정치 아니한다.\n② \"을\"은 자신의 피고용인, 가족, 기타 관계자 등에 의한 전항의 의무위반에 대하여 당해 행위자와 함께 공동의 책임을 부담하며 “을”의 관리감독상의 의무는 본 계약의 성립시점부터 종료한 후 3년이 경과되는 날까지 지속된다.\n③ 본조 제1항의 의무는 본 계약의 유지기간 동안은 물론 본 계약의 종료 후에도 유지된다.\n제19조 (경업금지 의무)\n① “을”은 “본 계약”의 존속기간 중과 “본 계약”이 종료된 날로부터 1년까지 “갑”의 허락 없이 국내에서 자기, 가족 명의 또는 제3자의 명의로 “갑”과 동일한 업종(타사 가맹점, 독립점포 및 가맹본부 경영을 포함한다)을 경영하거나 동일 사업에 투자하거나 자문을 하여서는 아니 된다.\n② “을”은 계약종료 후 “갑”의 허락 없이 자기, 가족 또는 제3자의 명의로 부정경쟁방지 및 영업비밀보호에 관한 법률을 위반하여 “갑”의 영업비밀이 침해되는 행위를 하여서는 아니 된다.\n③ 본 조 제1항 내지 제2항에 따른 경업금지 의무는 “본 계약”의 당사자로 기재되어 있지 않으나 가맹점을 실제로 운영한 실 운영자가 있는 경우 또는 “본 계약”의 당사자로 기재되어 있지 않으나 공동으로 운영한 동업자가 있는 경우 “을”과 동일하게 준수하여야 한다.\n위 내용에 동의함  [[서명:을]]\n\n【제4장 “을”의 영업활동과 “갑”의 지원】\n제20조 (경영지도)\n① “갑”은 “을”의 경영활성화를 위하여 슈퍼바이저, 지역관리자(가맹지역본부), 배송담당자 등을 파견하여 다음 각 호에 해당하는 사항에 대하여 가맹점의 경영지도를 할 수 있다.\n1. 계약이행(Contract): “본 계약”의 성실한 이행을 통한 브랜드 명성 유지 여부 확인\n2. 표준화(Standardization): 제공되는 표준화된 서비스의 유지 및 각 메뉴의 특성을 극대화하는 방법 등에 대한 해설 및 지도\n3. 시장조사(Market Research): 가맹점의 특성 및 시장변화 분석 방법에 대한 지도\n4. 판촉(Sales Promotion): 신규 고객 창출 및 판매 촉진활동 지도\n5. 가맹점의 경영상 발생하는 문제에 대한 분석 및 지도\n② “을”은 “갑”의 효과적인 경영지도를 위하여 “갑”이 요청하는 자료를 지정한 기간 내에 성실하게 보고하여야 한다.\n③ “을”은 “갑”이 제공하는 본조 제1항 각호에 의한 경영상의 정당한 규제를 성실하게 이행하여야 한다.\n④ “을”은 자신의 비용 부담으로 “갑”에게 특별 경영지도를 요청할 수 있다.\n제21조 (감독 및 시정 요구권 등)\n① “갑”은 “을”의 가맹점 경영상태를 파악하기 위하여 매뉴얼 등에서 제시한 관리기준에 의하여 정기적 또는 부정기적으로 “갑”의 직원을 통하여 “갑”이 정한 규정 이외의 품목 취급 여부, 공급품의 보관상태, 위생상태, 회계관리 등 매장 운영 전반에 대하여 점검 및 지도·관리·감독하고 그 결과에 대해 시정을 요구할 수 있다.\n② “을”은 “갑” 또는 “갑”이 지정한 자가 전항에 따른 점검이나 기타 가맹점의 재고·유지관리 상태를 조사하게 하기 위하여 영업시간 중 언제든지 자신의 가맹점에 출입할 수 있게 하여야 한다.\n③ “을”은 “갑”이 필요 시 소집하는 정기 또는 부정기적인 가맹점사업자 회의에 참석하여야 한다.\n④ “을”은 가맹점운영에 관하여 건실한 자금관리 관행을 가져야 하며 “갑”이 요구할 시 판매실적 등을 “갑”이 요구하는 양식에 의거·작성하여 “갑”에게 통보하여야 한다.\n제22조 (영업의 표준화와 판매가격)\n① “을”은 가맹사업의 통일성과 표준화를 위해 “갑”이 제시하는 상품 또는 서비스의 적절한 품질기준 및 가맹점 운영지침·매뉴얼 등을 준수해야 하며, “갑”으로부터 승인받은 메뉴만을 승인받은 판매 방식으로 고객에게 판매·제공하여야 한다. 판매·제공 방식에 있어서 “갑”이 허용하지 않은 도매, 온라인 공동구매, 밀키트, 비조리 형태 등으로 판매하여서는 아니된다.\n② “을”은 취급하는 메뉴(메뉴명, 메뉴의 구성품 포함)나 영업활동을 변경하는 경우 반드시 “갑”의 사전 서면 승인을 얻어야 한다.\n③ “을”은 가맹사업의 브랜드 통일성 및 서비스의 균일성을 유지하는데 필요한 “갑”이 정보공개서 또는 기타의 방법으로 제시한 필수 품목을 반드시 사용하여야 하며 특히 매뉴얼에 의한 메뉴 및 서비스의 균일성을 유지하여야 한다. 다만, 필수 품목은 부분적으로 변동이 있을 수 있다.\n④ “갑”은 “을”에게 가맹사업의 개선, 고객니즈의 변화, 경쟁업체의 출현, 시장변화, 경영환경의 변화 등으로 필요한 경우 가맹사업 전체의 경쟁력을 제고하기 위한 노력으로 기존 메뉴의 변경 또는 추가를 요구할 수 있으며 이 경우 “을”은 정당한 사유가 없는 한 이를 거절하지 못한다.\n⑤ “갑”은 시장 상황이나 소비자의 동향 또는 기타 사정을 고려하여, “을”에게 가장 적절하고 합리적이라고 생각되는 소비자 판매가를 정하여 권장할 수 있다. 다만, “을”이 해당 가격을 변경하고자 할 경우에는, “갑”이 정한 소정 양식에 의하여 “갑”에게 그 취지를 통지하고 “갑”과 사전 협의하여야 한다.\n제23조 (구입강제품목의 지정과 가격 산정 및 물품의 조달)\n① 구입강제품목은 신제품 출시, 기존 제품 철수 등의 사유로 그 내역을 변경할 수 있으며 이 때 변경된 내용이 기재된 구입강제품목의 내역을 “을”에게 다시 제공해야 한다. “갑”은 구입강제품목의 변경을 특별한 사정이 없는 경우 분기에 3회로 한정한다.\n② 구입강제품목의 공급가격 및 공급가격 결정기준은 [첨부 3]과 같다. 단, 천재지변, 전쟁, 전염병의 창궐, 자연재해 등 가맹본부의 책임없는 사유로 인한 전 세계적 수급불안정 등으로 인해 큰 폭의 가격 변동이 급작스럽게 발생하는 경우 [첨부 3]의 공급가격 결정기준을 따르지 않을 수 있다.\n③ 본 조 제2항에 따른 구입강제품목의 공급가격 및 공급가격 결정기준은 품목별 원가율 변경, 급격한 원자재 가격 인상 등의 사유로 변경할 수 있으며, 이때 변경된 내용이 기재된 구입강제품목의 내역을 “을” 에게 다시 제공해야 한다. 공급가격의 변경은 특별한 사정이 없는 경우 분기에 3회로 한정한다.\n④ “갑”은 [첨부 3]을 가맹계약서에 기재하여 제공하거나 POS 시스템·ERP 시스템·홈페이지·어플리케이션· 이메일 중 선택하여 “을”에게 제공할 수 있으며, 이러한 방법으로 통지된 사항은 가맹계약에 포함된다. 가맹본부는 통지한 내역을 따로 저장·관리하여 가맹점사업자가 언제든지 확인할 수 있도록 한다.\n⑤ “갑”은 구입강제품목의 거래조건을 가맹점사업자에게 불리하게 변경하는 경우 사전에 안성깍뚜기 가맹점사업자와 협의를 거치며, 변경 시 구체적 내역과 거래조건 변경 사유 및 근거, 협의 기간·협의 방식, 변경하고자 하는 거래조건에 공급가격이 포함된 경우 가격 변경이 [첨부 3]에 기재된 공급가격 산정방식에 부합되는지 여부에 대하여 사전에 “을”에게 통지한 후 협의한다. 통지는 문서, 내용증명 우편, 전자우편(이메일), 홈페이지, 어플리케이션, POS 시스템 등을 이용한다. 협의가 종료되면 “갑”은 협의 결과를 정리하여 안성깍뚜기 가맹점사업자에게 통지하기로 한다.\n⑥ “갑”은 “을”이 주문한 구입강제품목 또는 권유 품목에 대하여 “갑” 또는 “갑”이 지정한 업체의 배송일정에 따라 공급품을 공급하거나 공급 지시를 하기로 한다. 다만, 다음 각 호의 1에 해당하는 경우에는 그러하지 아니하다.\n1. “갑”이 보유하지 못한 상품의 경우\n2. “을”의 외상 매출금 미결제로 인한 배송 중단 및 결제 후 배송일 이외의 일자에 배송을 요청하는 경우\n3. 천재지변으로 인하여 공급품 공급이 지연되는 경우\n4. 국제간 마찰로 인하여 공급품 수입이 지연되는 경우\n5. 통상적인 공급량을 초과한 수요로 인한 절품의 경우\n6. “갑”과 “을”이 협의한 경우\n7. 기타 거래 관행상 인정되는 정상적인 물품공급이 곤란하다고 인정될 수 있는 사유 또는 “갑”의 귀책사유로 돌릴 수 없는 불가항력적인 사유가 발생한 경우\n⑦ 전항의 배송일정과 관련하여 “을”은 “갑”이 지정한 주문시간을 준수하여야 한다. 배송일정 및 루트에 따라 배송일은 변경될 수 있으며 변경 즉시 “갑”은 “을에게 통보하여 물류 수급에 지장을 주지 않도록 한다.\n⑧ “갑” 또는 “협력업체”의 배송 시 “을”의 수령지체(매장 부재 시 등)가 있는 경우 “갑” 또는 “협력업체”는 무 검수 입고 할 수 있으며, “을”은 입고한 물량에 대하여 하자가 있는 경우 24시간 이내에 이의를 제기할 수 있다. 단, 물품에 즉시 발견할 수 없는 하자가 있는 경우에는 “을”은 6월 내에 이의를 제기할 수 있으며 하자 여부에 대하여 “을” 스스로 입증하여야 한다.\n⑨ 전항과 관련하여 공급한 물량에 대하여 이의가 있을 경우 “갑” 또는 “을”은 전수 검수를 할 수 있다.\n⑩ “을”은 “갑” 또는 “협력업체”로부터 공급받은 공급품의 품질을 인수·보관·판매 시 최적의 상태로 유지하고, 취급 상품 중 유효기간 경과 및 변질품은 즉시 폐기해야 하며, 상품 관리 태만으로 인한 관계 법령 저촉 시 그 책임은 전적으로 “을”이 진다.\n⑪ “갑” 또는 “협력업체”로부터 공급받은 공급품의 위험부담은 그 인도 시기를 기점으로 하여 “을”에게 이전된다. 다만, 매매대금이 완불될 때까지 소유권은 공급자에게 유보되는 것으로 한다.\n⑫ “을”은 “갑” 또는 “협력업체”로부터 공급받은 공급품을 고객 판매 용도 외 타 안성깍뚜기 가맹점에 공급하거나 “갑”과 경쟁 관계에 있는 자에게 공급하여서는 아니되며 안성깍뚜기 가맹점 운영의 목적이 아닌 다른 목적으로 사용, 공급, 판매, 유통하는 등의 행위를 하여서는 아니 된다.\n제24조 (자점매입)\n① “을”은 “갑”이 지정한 구입강제품목에 대하여 안성깍뚜기 브랜드의 통일성을 유지하기 위하여 “갑” 또는 “협력업체”로부터 공급받는 것을 원칙으로 한다. 다만, 다음 각 호의 경우 “을”은 “갑”으로부터 승인을 받아 직접 공급품을 구매할 수 있다.\n1. “을”이 구입강제품목에 대하여 “갑”으로부터 자점매입 승인을 얻은 경우\n2. “갑” 또는 “협력업체”의 귀책사유로 공급을 7일 이상 지체하는 경우\n② 전항 각 호의 경우에도 “갑”이 제시하는 공급품 품질기준에 부합해야 한다.\n③ “을”이 본 조 제1항의 단서에 의하여 직접 구매하는 공급품에 대해서 “갑”은 언제든지 그 품질을 검사할 수 있으며 “을”은 “갑”의 품질검사에 적극적으로 협조하여야 한다.\n제25조 (가맹점운영권의 제한) “갑”은 “을”에게 다음 각 호의 1의 사유가 있는 경우 서면으로 예고한 후 “을”에 대한 “갑” 또는 “갑”이 지정한 협력업체의 공급품 공급을 중단하는 등 가맹점운영권을 제한할 수 있다. 이 경우 “갑” 은 재공급 등의 제한해제 조건을 지체 없이 “을”에게 통지하여야 한다.\n1. 제3조 제2항 및 제3항의 규정을 위반한 경우\n2. 제4조 제3항에서 허용한 영업표지의 사용범위 외에 “갑”의 서면 동의 없이 영업표지를 사용하는 경우\n3. 제4조 제4항의 규정을 위반하여 영업표지를 변경하여 사용하거나 양도한 경우\n4. 제8조 및 제9조, 제16조 및 제17조 또는 기타 대금의 약정한 납입기일을 경과하는 경우\n5. 제17조 규정에 의한 수시교육 및 재교육의 이행을 정당한 이유 없이 2회 이상 거부할 경우\n6. 제18조의 규정을 위반하여 비밀을 누설한 경우\n7. 제19조의 규정을 위반하여 경업행위를 하는 경우\n8. 제21조 제1항에 의한 “갑”의 시정요구를 3개월에 걸쳐 3회 이상 이행하지 않는 경우\n9. 제22조 제1항 내지 제4항의 규정을 위반하여 가맹사업의 통일성 유지를 저해할 경우\n10. 제22조 제5항의 규정을 위반하여 사전 협의 없이 가격을 변경하는 행위를 하는 경우\n11. 제23조 제10항의 규정을 위반하여 공급받은 상품에 대하여 가맹점 판매용도 이외로 사용할 경우\n12. 제24조의 규정을 위반하여 자점매입을 하거나 품질검사를 2회 이상 응하지 않는 경우\n13. 제26조 복장 규정 및 제27조 영업시간 규정을 위반한 경우\n14. 제28조 제3항의 규정을 위반하여 “갑”의 사전 승인 없이 가맹점의 설비를 변경하는 경우\n15. 제29조 규정에 의한 매출 자료 통지 및 제공의무를 다하지 않은 경우\n16. 제30조 규정의 광고비 분담을 정당한 이유 없이 거부하는 경우\n17. 제31조 제2항의 규정에 따른 사전 승인 없이 판촉 활동을 하거나 팜플렛, 리플렛, 카달로그, 쿠폰 등을 제작하여 브랜드 통일성 및 이미지를 훼손하였다고 판단되는 경우\n18. 제32조에 따른 운영 지침을 위반하는 경우\n19. “을”이 “갑”의 사전 승인 없이 제38조 제1항의 “양도 등”의 행위를 하는 경우\n20. “을” 또는 “을”의 피고용인이 위법행위 또는 가맹사업의 명성이나 신용을 훼손하는 등 사회상규에 반하는 행위로 인하여 “갑” 또는 다른 가맹점사업자에게 손해가 발생한 경우\n21. 기타 본 계약의 내용 및 별도 약정한 계약 내용을 위반한 경우\n제26조 (복장)\n① “을”의 매장에서 근무하는 자(이하 “매장근무자”라 한다)는 “갑”이 지정한 복장을 착용하여야 한다.\n② “갑”은 매장근무자의 복장의 색깔·규격을 매뉴얼 등을 통하여 통지한다.\n③ “을” 및 매장근무자가 규정된 복장을 착용하지 않는 경우, 가맹점 내에서 근무할 수 없으며 “갑”은 “을”에게 이를 시정할 것을 요구할 수 있다.\n④ “갑”은 “을”의 청구에 따라 종업원의 복장을 공급할 수 있다.\n제27조 (영업시간)\n① “을”은 최소영업일 주6일을 준수하여야 하며 10:00시 개점하여 22:00시 마감하는 것을 원칙으로 한다.\n② “을”은 휴업하고자 하는 경우 그 사유를 기재하여 서면으로 “갑”에게 휴업하기 7일 전까지 신청하여야 하며 “을”의 사유가 정당할 시 “갑”은 승인한다. 단, “을”은 “갑”의 사전 동의 없이 3일 이상 휴업하여서는 아니된다.\n제28조 (시설 및 기기의 유지 관리)\n① “을”은 청결한 가맹점환경을 유지하기 위하여 최선의 노력을 하여야 한다.\n② 본 계약기간 중 또는 본 계약이 갱신되어 “을”이 가맹점 운영을 계속하는 경우 “을”은 계약기간동안 및 계약의 갱신 시에 가맹점의 시설, 장비, 인테리어 등의 노후화가 객관적으로 인정되는 경우 또는 위생이나 안전의 결함으로 인하여 가맹사업의 통일성을 유지하기 어렵거나 정상적인 영업에 현저한 지장을 주는 경우에는 인테리어 및 간판 등 제반 설비를 “갑”의 요청에 따라 교체·보수하여야 한다. 교체·보수에 관한 비용은 가맹사업거래의 공정화에 관한 법률 제12조의 2 및 관련 법규에 따라 협의하여 부담한다.\n③ “을”은 [첨부 1]의 소재지 상의 가맹점 내의 가맹점의 설비를 “갑”의 사전 서면 승인 없이 변경하여서는 아니 된다.\n제29조 (회계자료 및 통지의무)\n① “을”은 가맹점 영업과 관련하여 영업장부, POS, ERP시스템, 회계장부(이하 “회계자료”라 한다)등을 성실히 작성·유지하여야 한다.\n② “을”은 공급품의 구입과 판매에 관한 회계자료 등 “갑”의 통일적 사업경영 및 판매 전략의 수립에 필요한 자료의 유지와 제공을 하여야 한다.\n③ “을”은 “가맹사업거래의 공정화에 관한 법률”에 의한 “갑”의 정보공개서 작성을 위하여 연 매출액에 대하여 “갑”의 요청이 있을 경우 성실히 자료를 제시하여야 한다.\n④ “갑”은 본조 제1항 내지 제3항의 규정에 의한 자료의 확인과 기록을 위하여 “을”의 가맹점에 출입·조사할 수 있다.\n⑤ “을”은 사업장소, 대표자 및 가맹점관리자 인적 사항 등 사업자 등록 상 또는 영업상의 변동사항이 발생한 경우에는 즉시 “갑”에게 통지하여야 한다.\n⑥ “을”은 “갑”으로부터 사용허락을 받은 영업표지 및 지식재산권의 권리에 대한 침해를 이유로 제3자가 소를 제기하는 경우에는 이를 즉시 “갑”에게 통지하여야 한다.\n제30조 (광고)\n① “갑”은 가맹사업의 활성화를 위하여 안성깍뚜기의 공동광고(브랜드 광고와 상품광고, 가맹점 모집 광고 등을 포함한다)를 총괄하며 “갑”의 경영적 판단과 결정에 따라 광고에 사용되는 소재와 매체, 횟수, 시행 일자 및 기간 등의 계획을 수립·시행할 수 있다. 단 가맹점사업자가 전부 또는 일부를 부담하는 광고를 실시하는 경우 가맹점사업자의 비용 부담에 관하여 전체 가맹점사업자 중 50% 이상의 가맹점사업자의 동의를 받아야 한다.\n② 전항에 따라 시행되는 광고활동 중 상품광고와 브랜드 광고는 “갑”의 경영방침에 따라 그 대금의 일부(가맹본부 25%, 가맹점사업자 측 75% 분담[“을”의 부담액: 1/가맹점사업자 수]원칙이며 사정에 따라 변경 가능)가 “을”에게 청구될 수 있다.\n③ 본 조 제1항에 따라 시행되는 광고활동 중 상품광고와 브랜드 광고 및 가맹점 모집 광고를 혼합한 광고는 “갑”의 경영방침에 따라 그 대금의 일부(가맹본부 50%, 가맹점사업자 측 50% 분담[“을”의 부담액: 1/가맹점사업자 수]원칙이며 사정에 따라 변경 가능)가 “을”에게 청구될 수 있다.\n④ 본 조 제1항의 공동광고 활동 중 가맹점 모집 광고는 “갑” 자신의 비용으로 시행한다.\n제31조 (판촉)\n① 판촉 활동은 각 가맹점 별로 개별 판촉활동과 전국 또는 지역단위 가맹점 및 직영점에 공통으로 적용되어 시행되는 공동 판촉활동으로 구분된다.\n② 개별 판촉활동은 “을”이 가맹점 오픈 후 단독으로 시행하는 판촉활동으로서 “을”은 매장의 영업활성화를 위하여 자신의 노력으로 판촉활동을 실시하여야 하며 “갑”의 지도와 통제가 있을 경우 최대한 협조하여 판촉활동을 진행하여야 한다. 단, 판촉활동 등을 위한 팜플렛, 리플렛, 카달로그, 쿠폰 등의 내용은 안성깍뚜기 브랜드의 통일성 및 이미지 유지를 위하여 “갑”의 승인을 받아야 하며 제작비용은 “을”이 부담한다.\n③ 공동 판촉 활동은 “갑”이 가맹사업의 활성화를 위하여 전국 규모 및 지역 단위의 할인판매, 경품제공, 이벤트, 할인카드, 멤버십 제휴서비스, 포인트 적립·이용 서비스, 배달 어플리케이션 이용, 카드사 프로모션 등과 같은 판촉 활동을 시행하는 것으로 가맹점사업자가 전부 또는 일부를 부담하는 판촉행사를 실시하는 경우 전체 가맹점사업자 중 70% 이상의 가맹점사업자의 동의를 받아야 한다. 다만, 해당 판촉행사의 비용 부담에 동의한 가맹점사업자만을 대상으로 하여 이를 실시할 수 있다.\n④ “갑”은 판촉 활동의 횟수, 시기, 방법, 내용 등을 가맹사업의 원활한 운영과 필요에 따라 이를 조정할 수 있다.\n제32조(기타 주요 운영지침)\n① “을”은 관련 법령을 준수하여 가맹점을 운영 유지하여야 하며, 관계기관으로부터 여하한 형태의 행정 처분 등을 받은 경우, 그 사실과 내용을 즉시 “갑”에게 통보하여야 한다.\n② “을”은 고객으로부터 발생하는 민원의 처리를 1차적으로 담당하여야 한다. 계약이 종료된 후 “을”의 귀책사유로 인하여 발생한 고객 불만의 경우에는 “갑”이 처리한 후 이에 소요된 비용을 “을”에게 청구하며, “을”은 “갑”의 청구가 있는 날로부터 3일 이내에 비용을 지급하여야 한다.\n③ “을”은 “갑”이 제공하지 않았거나 서면 동의가 없는 게시물을 “을”의 가맹점 내외부에 부착하지 아니한다.\n④ “을”은 “갑”의 사전 승인 없이는 가맹점을 다른 목적으로 사용할 수 없으며, 가맹점 내에 샵인샵 매장을 개설하거나 가맹점 운영과 관계없는 상품 및 서비스를 판매·제공할 수 없다.\n⑤ “을”은 “갑”이 본 가맹사업의 목적 달성을 위해 광고·홍보·마케팅 목적으로 운영하는 공식 커뮤니케이션 서비스(커뮤니티 또는 모임, 동호회·블로그·SNS·인터넷 사이트 등 형태를 불문한다. 이하 “커뮤니케이션 서비스”라 한다)와 유사한 커뮤니케이션 서비스를 개설하여 운영할 수 없으며, 이 커뮤니케이션 서비스는 온라인·모바일·오프라인을 불문한다. 단, “갑”의 사전 서면 동의를 얻는 경우에는 가능하다.\n⑥ “을”은 온라인 또는 오프라인에 “갑” 또는 “갑”의 직원이나 안성깍뚜기, 타 안성깍뚜기 가맹점에 대한 비방이나 욕설 행위를 하여서는 아니되며, 이로 인하여 “갑” 또는 “갑”의 직원이나 안성깍뚜기, 타 안성깍뚜기 가맹점에 부정적인 이미지가 생기는 경우 게시물을 즉시 삭제 조치 하여야 하고, 상대방에 대하여 발생한 손해를 배상하여야 하며, 피해가 원상복구 될 수 있도록 최선의 협조를 다하여야 한다.\n⑦ “을”은 본 계약상의 계약 조건 및 내용, 각종 계약서, 가맹점 운영 전과 운영 과정에서 “갑” 또는 “협력업체”로부터 제공받는 매장 운영과 관련한 자료, “갑”의 가맹점 공지사항, 협력업체 정보, 원·부자재의 정보, 디자인물 등에 대한 관리를 비밀로 유지하여야 하며, 제3자에게 누설하여서는 아니된다.\n⑧ “갑”은 본 가맹사업의 통일성 유지 및 불법 음원 사용에 따른 분쟁의 예방을 위하여 “을”이 매장 내에서 사용하는 배경음악(BGM; Background Music)의 종류와 범위 등에 대한 기준을 제시할 수 있으며, 이 경우 “을”은 이에 따라야 한다. “갑”은 “을”에게 BGM 제공업체와의 거래를 권장할 수 있다.\n위 내용에 동의함  [[서명:을]]\n\n【제5장 계약의 해지 및 종료】\n제33조 (계약의 해지)\n① “갑”은 다음 각 호의 1에 해당하는 경우 계약의 위반사실을 명시하여 이를 시정하도록 요구하는 문서를 “을”에게 2회 이상 통지하고 2개월이 지나도 시정되지 않으면 본 계약을 해지 할 수 있다.\n1. “을”이 제25조 각 호의 1에 해당하는 위반행위를 하여 더 이상 가맹점 운영이 어렵다고 판단될 경우\n2. “을”의 귀책사유로 제8조 내지 제15조의 이행이 완벽하게 이루어지지 않아 개점이 3개월 이상 지연되거나 이에 따른 금전 채무지급에 관하여 “을”이 별도 약정한 날짜를 지키지 않는 경우\n② “을”은 다음 각 호의 1에 해당하는 경우 위반사실을 명시하여 시정하도록 요구하는 문서를 “갑”에게 통지하고 1개월이 지나도 시정되지 않으면 “본 계약”을 해지 할 수 있다.\n1. “갑”이 제5조에서 부여한 영업지역에 부당하게 직영점 또는 가맹점을 설치하는 경우\n2. “갑”이 가맹점 운영에 필요한 공급품에 대하여 부당하게 공급을 거절하는 경우\n③ “갑”은 다음 각 호의 1에 해당하는 경우 최고 없이 즉시 본 계약을 해지할 수 있다.\n1. “을”에게 파산 신청이 있거나 강제집행절차 또는 회생절차가 개시된 경우\n2. “을”이 발행한 어음·수표가 부도 등으로 지불정지 된 경우\n3. 천재지변, 중대한 일신상의 사유 등으로 “갑” 또는 “을”이 더 이상 가맹사업을 영위할 수 없게 된 경우\n④ “갑”은 다음 각 호의 1에 해당하는 경우에는 최고 없이 즉시 본 계약을 해지할 수 있다.\n1. “을”이 가맹점 운영과 관련되는 법령을 위반하여 다음 각 목의 어느 하나에 해당하는 행정처분을 받거나 법원 판결을 받음으로써 가맹본부의 명성이나 신용을 뚜렷이 훼손하여 가맹사업에 중대한 장애를 초래한 경우\n가. 위법사실을 시정하라는 내용의 행정처분\n나. 위법사실을 처분 사유로 하는 과징금·과태료 등 부과처분\n다. 위법사실을 처분 사유로 하는 영업정지 명령\n2. “을”이 가맹점 운영과 관련되는 법령을 위반하여 자격·면허·허가 취소 또는 영업정지 명령(15일 이내의 영업정지 명령을 받은 경우는 제외한다) 등 그 시정이 불가능한 성격의 행정처분을 받은 경우. 다만, 법령에 근거하여 행정처분을 갈음하는 과징금 등의 부과 처분을 받은 경우는 제외한다.\n3. “을”이 본 조 제1항 각 호의 위반에 따른 “갑”의 시정요구에 따라 위반사항을 시정한 날부터 1년(계약갱신이나 재계약된 경우에는 종전 계약 기간에 속한 기간을 합산한다) 이내에 다시 같은 사항을 위반하는 경우. 다만, “갑”이 시정을 요구하는 서면에 다시 같은 사항을 1년 이내에 위반하는 경우에는 가맹사업거래의 공정화에 관한 법률 제14조 제1항의 절차를 거치지 아니하고 가맹계약이 해지될 수 있다는 사실을 누락한 경우는 제외한다.\n4. “을”이 가맹점 운영과 관련된 행위로 형사처벌을 받은 경우\n5. “을”이 뚜렷이 공중의 건강이나 안전에 급박한 위해를 일으킬 염려가 있는 방법이나 형태로 가맹점을 운영하고 있으나, 행정청의 시정조치를 기다리기 어려운 경우\n6. “을”이 정당한 사유 없이 연속하여 7일 이상 영업을 중단한 경우\n⑤ “갑”이 예상치 못한 사정으로 가맹사업을 중단하게 될 경우 “갑”은 이를 미리 “을”에게 알리고 협의 후 계약을 해지할 수 있다. 이때 “갑”이 “을”로부터 수령한 가맹금 중 이행 의무가 남아 있는 부분이 있을 경우 “을”은 계약 해지와 함께 “갑”의 귀책 정도에 따라 가맹금 중 미 이행 부분 중 일부 또는 전부의 반환을 청구 할 수 있다.\n제34조 (계약의 종료와 그 조치) 본 계약이 해지 또는 기간만료로 인하여 종료된 경우 가맹점운영권이 만료된 것으로 보며 후속조치는 다음 각 호와 같이 진행된다.\n1. “을”은 “갑”에게 사용 허가를 받은 영업표지가 인쇄된 간판 및 기타 표시물을 즉시 철거하여야 한다. 이때 철거 비용은 계약의 종료 또는 해지가 “갑”의 귀책사유로 인해 종료되는 경우 외에는 “을”이 부담한다.\n2. “을”은 “갑”으로부터 사용 허가를 얻어 사용하던 상호, 간판, 기타 표시물 등을 변형하여 “갑”이 소유하고 있는 상표권의 권리범위를 침해하여서는 아니 된다.\n3. “을”은 협력업체로부터 지원 받은 기기 등을 임의 철거를 하지 못하며 지원 받은 품목을 반환해야 한\n다. 이 경우 계약 종결을 이유로 “갑”이 이미 제공한 공급품을 “갑”에게 반환 청구할 수 없다. 단, 상호 협의하여 반환품목을 결정할 수 있다.\n4. “을”은 가맹점운영에 관한 모든 관계서류(계약서, 매뉴얼 등)를 반환하여야 하며, “갑”이 제공한 시스템의 사용을 즉시 중단하여야 한다.\n5. “을”은 계약 유효기간 동안이나 종결 후에도 경쟁 관계에 있는 자에게 영업내용이나 고객을 넘겨주는 행위 또는 “갑”에 대한 신용을 해치거나 비방하는 행위를 하여서는 아니 된다. 또한 “을”이 보유하고 있는 고객 정보는 계약이 종료된 날로부터 “갑”의 소유이며, “을”은 이를 삭제하거나 유출하여서는 아니 되고 “갑”의 안내에 따라 처리하여야 한다.\n6. “을”은 온·오프라인 또는 유선상 “갑” 또는 안성깍뚜기를 나타내는 모든 컨텐츠, 사이트, 전화번호, 지역정보 등을 즉시 삭제하여야 한다.\n제35조 (위약벌)\n① “을”이 계약 기간 내 또는 계약 종료 이후 제18조(비밀유지 의무) 또는 제19조(경업금지 의무)를 위반하는 경우에는 “을”은 “갑”에게 위약벌로 각각 금오천만원(\\50,000,000)을 지급하여야 한다.\n② “을”이 제23조 제1항의 공급품에 대하여 제24조 제1항 제1호 내지 제3호의 경우를 제외하고 자점매입을 한 경우 “을”은 “갑”에게 위약벌로 금오천만원(\\50,000,000)을 지급하여야 한다.\n③ “을”이 제33조 제2항의 절차를 지키지 않고 가맹점의 운영을 일방적으로 중단·폐업 처리하거나 “갑” 이 사용을 허락한 영업표지를 사용하지 않는 점포로 운영 또는 양도한 경우 “을”은 “갑”에게 위약벌로 금오천만원(\\50,000,000)을 지급하여야 한다. 특히 “을”이 제33조 제2항의 사유를 제외하고 “갑”의 귀책사유 없는 이유로 계약기간 내에 해지를 하는 경우에는 위약벌로서 금오천만원(\\50,000,000)을 “갑”에게 지급하여야 한다.\n④ “을”이 계약의 종료 또는 해지 후 “갑”이 계약 기간 내에 사용을 허락한 영업표지 등을 상호, 간판, 기타 표시물 등에 무단으로 사용하거나 가맹점 운영과 관계된 서류(계약서, 매뉴얼 등)를 계약 종료일까지 반환하지 않는 경우 “을”은 계약 종료 익일부터 위약벌로 1일당 금삼십만원(\\300,000)씩 “갑”에게 지불하여야 한다.\n제36조 (손해의 배상)\n① 제35조에 의한 위약벌 이외에 “갑” 또는 “을”에게 손해가 발생한 경우 손해를 입은 자는 그 상대방에 대하여 손해배상을 청구할 수 있다.\n② “갑” 또는 “갑”의 임원의 위법행위 또는 가맹사업의 명성이나 신용을 훼손하는 등 사회상규에 반하는 행위로 인하여 “을”에게 손해가 발생한 경우 “갑”은 “을”에게 그 손해를 배상하여야 한다.\n③ “갑”이 본 계약과 관련하여 “을”이 “갑”에게 지급하여야 하는 금전을 할인 또는 면제하였거나 무상으로 “을”에게 물품을 지원한 경우에 “을”이 \"갑“의 귀책사유 없는 이유로 계약기간 내에 해지를 하거나 ”을“의 귀책사유로 인하여 본 계약이 종료되는 경우에는, ”을“은 ”갑“이 할인 또는 면제한 금전을 ”갑“에게 지급하여야 한다. ”갑“으로부터 무상으로 지원받은 물품이 있는 경우에는 지원받은 당시의 가액으로 지급하여야 한다.\n④ “을” 또는 “을”의 피고용인이 위법행위 또는 가맹사업의 명성이나 신용을 훼손하는 등 사회상규에 반하는 행위로 인하여 “갑”에게 손해가 발생한 경우 “을”은 “갑”에게 그 손해를 배상하여야 한다.\n제37조 (가맹금 반환의 예외)\n① 가맹점 오픈 후 최초 계약기간 내에 해지된 경우 “갑”은 “을”로부터 지급 받은 가맹금은 소멸되는 것을 원칙으로 한다. 다만, “갑”이 가맹사업거래의 공정화에 관한 법률상 가맹금 반환 사유에 해당하는 행위를 하여 “을”이 가맹금 반환 청구 절차에 따라 적법하게 가맹금 반환 청구를 하는 경우 가맹금 중 일부가 반환 될 수 있다.\n② 반환되는 금전이 있을 경우 그 범위에 대하여는 가맹계약의 체결경위, 지급된 금전의 성격, 가맹계약 기간, 계약이행기간, 가맹사업당사자의 귀책 정도 등을 고려하여 그 반환 범위가 변경 될 수 있다.\n제38조 (영업의 양도 등)\n① “을”은 “을”의 개인적 적성과 경영마인드 및 자금동원능력이 반영되어 본 계약상 그 지위가 결정되었다는 점을 인정하고, 제3자에게 가맹점운영권을 양도, 전대, 임대, 영업재산을 담보로 제공, 사업자명의 변경, 위탁 경영하는 경우 등(이하 “양도 등”이라 한다)에는 사전에 “갑”의 승인을 얻어야 한다.\n② “을”은 전항의 승인을 양도 등에 앞서 60일 전에 “갑”에게 서면으로 요청하여야 한다. “갑”은 요청을 받은 날로부터 30일 이내에 서면으로 승인 또는 거절의 의사표시를 하여야 한다. “갑”의 사전승인 없이 이루어진 “양도 등”은 “갑”에 대하여 효력이 없으며 “갑”은 본 계약을 해지할 수 있다.\n③ “갑”이 전항에 따라 승인을 한 경우 대상자는 승낙 통지를 받은 날로부터 7일 내에 “갑” 및 “을”과 양수계약 또는 별도 약정을 체결하여야 한다. 이때, “을”은 잔여기간에 대한 가맹점운영권을 포기하며 “갑”은 제8조 제4항에 따라 계약이행보증금의 정산서와 정산액을 지급한다. 만일 이 기간이 경과한 경우에는 “갑”은 전항에 따른 승인을 철회할 수 있다.\n④ 본조 제3항에 따른 승인을 득한 경우 “을”의 양수인에게는 잔여계약 기간에 대하여 가맹점운영권이 인정되며, 양수인은 양수에 따른 교육이수를 하여야 하며 교육비 금삼백삼십만원(\\3,300,000, 부가세 포함), 계약이행보증금 금이백만원(\\2,000,000) 등을 “갑”에게 지급하여야 한다. 다만, 양수인이 원할 경우 신규가입조건과 동일한 조건으로 가맹계약을 체결할 수 있다.\n⑤ 제3자에게 양도를 한 양도인 “을”은 제5조의 영업지역 내에서 자신 또는 제3자의 이름으로 안성깍뚜기와 동일 영업을 하여서는 아니 된다.\n⑥ “갑”이 안성깍뚜기 가맹사업을 다른 사업자에게 양도하는 경우 “을”은 양수한 사업자와 가맹계약을 유지하는 것을 원칙으로 한다. 다만, “을”은 새로운 사업자와 계약을 체결할 의사가 없으면 기존 가맹계약을 해지 할 수 있다. 이때 “갑”이 “을”로부터 수령한 가맹금 중 이행 의무가 남아 있는 부분이 있을 경우 “을”은 계약 해지와 함께 “갑”의 귀책 정도에 따라 가맹금 중 미 이행 부분 중의 일부 또는 전부의 반환을 청구 할 수 있다.\n제39조 (영업의 승계)\n① 계약기간 중 “갑”으로부터 아래의 사항을 승인을 받은 경우에는 전조의 규정에도 불구하고 본 계약에 따른 영업을 승계한 것으로 본다.\n1. 직계 존비속에게 영업을 승계하는 경우\n2. 점포를 다른 장소로 이전하여 영업을 계속하는 경우\n② 전항 제1호의 경우 “을”의 상속인은 가맹점 영업의 상속과 관련하여 민법상의 규정에 따르며, 가맹점 영업을 하고자 하는 경우 “을”의 상속인이 영업을 개시하기 5일 전까지 교육비 금삼백삼십만원 (\\3,300,000, 부가세포함), 계약이행보증금 금이백만원(\\2,000,000)을 “갑”에게 납부하고 개점 전 교육을 이수하여야 한다.\n③ “갑”은 “을”의 상속인이 전 항에 따른 교육비와 계약이행보증금을 납부하지 않거나 교육 상태가 미흡한 경우 또는 안성깍뚜기 가맹사업을 하는 데에 있어 적절하지 않다고 판단 할만한 결격사유가 있는 경우에는 “을”의 상속인의 가맹점 영업을 허가하지 않을 수 있다. 이에 따라 개점이 지연되는 경우 이로 인하여 발생한 손해는 “을”의 상속인이 전적으로 책임을 진다.\n위 내용에 동의함  [[서명:을]]\n\n【제6장 기타】\n제40조 (지연이자)\n① 본 계약에 규정된 금전지급의무 또는 본 계약의 위반으로 부담하는 금전지급의무의 이행을 지체하는 경우에는 지급기일을 경과하면 미지급액에 대하여 지급기일의 다음날로부터 지급하는 날까지 연 이율 20%의 지연이자를 가산한다.\n② “을”이 미지급한 채무액은 이자, 원금의 순서로 충당하고, 먼저 발생한 채무부터 우선 충당한다.\n제41조 (통지방법)\n① “본 계약”상 필요한 상대방에 대한 모든 통지는 서면으로 하되, 인편 또는 우편으로 “갑” 또는 “을”의 계약상 주소지로 배달되어야 한다. 단, 별도의 주소를 상대방 당사자에게 서면으로 통지한 경우는 예외로 한다.\n② 동일 가맹점에 가맹계약을 함께 체결한 자가 2인 이상(동업 등)인 경우 “갑”은 명의자 중 1인에게 계약과 관련된 사항을 통지 및 이행함으로써 모든 의무와 책임을 면한다. 다른 명의자는 이를 이유로 이의를 제기할 수 없다.\n제42조 (동의와 권리행사)\n① “갑” 또는 “을”은 본 계약에 의하여, 상대방의 사전 동의를 구하는 경우, 이를 서면으로 하여야 한다.\n② “갑” 또는 “을”이 상대방과 특정한 계약 위반 사실에 대한 손해 배상에 관한 합의를 한 경우, 그 합의의 효과는 당해 사실에 국한되며, 특별한 사정이 없는 한 이로써 이전에 발생한 손해 배상 청구권이 소멸 되지 않는다.\n제43조 (계약의 효력 및 변경)\n① 본 계약은 “갑”과 “을” 사이에서 논의된 모든 사항을 규정한 최종 계약이다. 따라서 양당사자는 본 계약이 체결되기까지의 과정에서 교환된 일체의 구두 또는 서면에 의한 의견, 상담, 권고, 협의 등을 이유로 본 계약과 다른 주장을 할 수 없다.\n② 본 계약은 상호 서면에 의한 합의가 없으면 변경되지 아니한다. 다만, 관련법의 제정 및 개정 또는 양당사자 사이의 서면 합의, 경영방침의 변경이 있을 시에는 “을”에게 사전 통보한 후에 계약조건을 수정할 수 있다.\n제44조 (분쟁해결 및 관할법원)\n① “갑”과 “을”간에 본 계약과 관련하여 분쟁이 발생할 경우 “갑”(“갑”의 임직원 포함)과 “을” 양당사자가 대화와 협상을 통하여 분쟁해결 노력을 한다.\n② 양 당사자의 대화와 협상으로 분쟁이 해결되지 않는 경우 가맹거래사 또는 가맹사업거래 분쟁조정협의회의 의견을 청취하고 조정을 받을 수 있다.\n③ 본 계약에 관한 소송 관할은 민사소송법의 규정을 따른다. 다만, “갑”과 “을”이 합의하여 관할법원을 달리 정할 수 있다.\n④ 본 계약서에 명시되지 않은 사항에 대해서는 일반적인 상관례에 따른다.\n제45조 (보험)\n① “을”은 본 계약 기간 동안 가맹점 영업과 관련하여 “을”의 종업원, 기타 고객 등 제3자의 생명, 신체, 재산상의 손해를 보상하기에 충분한 보험(화재, 영업배상, 고용보험 등)에 가입하여야 한다.\n② “갑”은 “을”에게 안성깍뚜기 가맹점사업자들이 통일적으로 가입하는 보험의 가입을 권유할 수 있다.\n③ 전항의 권유에 의하여 “을”이 보험에 가입하는 경우 보험업자, 보험의 종류, 피보험자는 “을”이 정한다.\n④ “을”은 보험업자, 보험의 종류, 피보험자 등 보험의 내용을 변경할 경우 보험기간 만료 전 1개월 이내에 “갑”에게 그 사실을 통지한다. “을”은 변경된 보험에 대하여 신규가입을 증명하는 보험증서 사본을 “갑”에게 교부하여야 한다.\n⑤ “을”이 가입한 보험이 손해배상에 충분하지 않다고 판단되는 경우에는 “갑”은 “을”에 대하여 추가로 보험에 가입할 것을 요구할 수 있다. “갑”이 이러한 요구를 하지 않았다 하여 “을”의 배상책임이 면책되거나 “갑”에게 배상책임이 이전 되지 아니한다.\n제46조 (사전 정보제공 및 설명의무)\n① “갑”은 계약을 체결하기 전에 가맹희망자에게 정보공개서와 본 가맹계약서를 제공하고 충분한 숙고기간(14일, 가맹거래사 또는 변호사 자문 시 7일)을 부여하였으며 “을”에게 가맹계약 체결일 전에 가맹계약서를 사전 제공하였다.\n② “을”은 “갑”이 정보공개서를 제공하지 않거나 정보공개서를 제공하였더라도 숙고기간 이내에 “갑”이 가맹계약을 요청하여 계약이 체결되었거나 가맹금의 지급을 요청하여 가맹금이 지급된 경우 “을”은 계약체결일로부터 4개월 이내에 서면으로 “갑”에게 가맹금의 반환을 요청할 수 있다.\n제47조 (특약사항)\n“갑”과 “을”은 “본 계약”에 결부하여 다음 각 호의 사항을 특약하며, 개별조항 중 본조에서 정한 특약과 배치되는 경우에는 다음의 특약이 우선하여 “본 계약”에 적용된다.\n\n{{특약사항}}\n위 내용에 동의함  [[서명:을]]\n\n본 계약이 적법하게 체결되었음을 증명하기 위하여 본 계약서 2부를 작성하여 “갑”과 “을”이 각각 서명, 날인하여 1부씩 보관한다.\n{{계약체결일}}\n\n갑\n상 호 : 주식회사 푸름에프엔비\n대 표 자 : 김영진  [[서명:갑]]\n사업자등록번호 : 644-86-01384\n주 소 : 경기도 화성시 동탄대로 181, 201동 1704호\n연 락 처 : 1566-5875\n\n을\n가 맹 점 명 : 안성깍뚜기 {{점포명}}\n성 명 : {{가맹점 사장님명}}  [[서명:을]]\n가 맹 점 주 소 : {{점포소재지}}\n자 택 주 소 : {{을:자택 주소}}\n연 락 처 : {{을:연락처}}\n주민번호앞자리 : {{을:주민번호 앞자리}}\n\n【첨부1】 가맹점의 표시\n점포소재지(주소) : {{점포소재지}}\n가맹점명 : 안성깍뚜기 {{점포명}}\n가맹점사업자명 : {{가맹점 사장님명}}\n\n가맹점의 영업지역 : {{영업지역}}\n*영업지역 지도 표기시 아래 지도에 표시된 범위에 한합니다. 단 특수상권인 백화점, 쇼핑몰, 마트, 시장, 영화관, 극장, 역사, 지하상가, 공항, 고속도로 휴게소, 대형병원, 학교, 관공서, 호텔, 리조트, 군부대 등은 별도의 영업지역으로 귀하의 영업지역에서 제외하며, 계약체결 당시 존재하는 특수상권을 비롯하여 계약 기간 중에 신설되는 특수상권도 영업지역에서 제외합니다. 만일 귀하의 매장이 특수상권에 위치하는 경우 귀하의 영업지역은 해당 특수상권 내로 한정합니다.\n본인 성명 {{가맹점 사장님명}}  [[서명:을]]\n\n【첨부2】 가맹비 등 납입\n아래의 가맹비 등을 납입하는 것을 동의하였습니다.\n   · 가입비(가맹비) : {{가입비}}\n   · 교육비 : {{교육비}}\n   · 계약이행보증금 (부가세 없음) : {{계약이행보증금}}\n   · 로열티 : {{로열티}}\n   · 비고 : {{가맹비 비고}}\n   (금액은 부가세 포함, 단위: 원)\n* 본 계약과 관련하여 귀하가 가맹본부에 지급하여야 하는 금전을 가맹본부가 할인 또는 면제하였거나 무상으로 귀하에게 물품을 지원하였을 때, 귀하가 가맹본부의 귀책사유 없는 이유로 계약기간 내에 해지를 하거나 귀하의 귀책사유로 인하여 본 계약이 종료되는 경우에는, 가맹본부가 할인 또는 면제한 금전을 가맹본부에 지급하여야 합니다. 가맹본부로부터 무상으로 지원받은 물품이 있는 경우에는 지원받은 당시의 가액으로 지급하여야 합니다.\n본인 성명 {{가맹점 사장님명}}  [[서명:을]]\n\n【첨부3】 구입강제품목\n※ 귀하는 아래의 품목을 가맹본부가 지정한 거래처를 통하여 구입 및 필수적으로 사용하여야 하며 이를 위반하는 경우 가맹계약 해지 사유가 될 수 있습니다. (2026년 4월 20일 기준)\n   1. 쭈꾸미 (L, 2L) · 5.4kg 1박스 · 제3자 공급 · 밀라노푸드시스템 (경기 고양시 일산서구 간산로 69번길 48) · 공급가격 60,510원(부가세 포함) · 매입원가에 가맹본부의 마진 약 10%를 포함하여 결정 · 차액가맹금 X\n   2. 쭈꾸미 양념 (매운맛, 순한맛) · 14kg 1박스 · 제3자 공급 · 제조컴퍼니 (경기 용인시 한일로 48) · 공급가격 180,000원(부가세 포함) · 매입원가에 가맹본부의 마진 약 55~60%를 포함하여 결정 · 차액가맹금 X\n   3. 양념쭈꾸미 원팩 (매운맛, 순한맛) · 3kg×6 1박스 · 제3자 공급 · 밀라노푸드시스템 (경기 고양시 일산서구 간산로 69번길 48) · 공급가격 232,500원(부가세 포함) · 매입원가에 가맹본부의 마진 약 10%를 포함하여 결정 · 차액가맹금 X\n상기 표에 기재된 물품을 구입하는 경우 당사 또는 당사의 특수관계인에게 이익이 발생할 수 있으며 이는 로열티와 별도로 당사가 본 가맹사업을 통하여 수취하는 이익임을 확인합니다.\n본인 성명 {{가맹점 사장님명}}  [[서명:을]]\n\n【첨부4】 권유 품목(권장 품목)\n※ 가맹본부는 현재 귀하에게 구입을 권장하는 품목이 없습니다. 다만 추후 구입권장품목이 생기는 경우 이를 귀하에게 안내하며 이는 가맹계약의 내용에 포함됩니다.\n귀하는 가맹사업의 통일성을 위하여 구입권장품목을 필수적으로 사용하여야 하고 이를 위반하는 경우 가맹계약 해지 사유가 될 수 있습니다.\n본인 성명 {{가맹점 사장님명}}  [[서명:을]]\n\n【첨부5】 가맹계약서, 정보공개서 수령날짜 확인서\n본인은 가맹본부 주식회사 푸름에프엔비로부터 안성깍뚜기 가맹계약서와 정보공개서를 가맹계약 체결 14일 전에 제공 받았으며 이에 대한 정보를 충분히 검토하였습니다.\n수령일 : {{정보공개서 제공일}}\n본인 성명 {{가맹점 사장님명}}  [[서명:을]]\n\n【첨부6】 비밀유지 확약서\n본인은 가맹본부 주식회사 푸름에프엔비로부터 안성깍뚜기 가맹계약서와 정보공개서를 수령하는 경우에 주식회사 푸름에프엔비의 영업비밀, 기타 사업에 관한 자료와 정보 등을 무단으로 공개, 유출, 복사 또는 제3자에게 누설하지 않을 것이며, 본 계약이 성사되지 않을 경우 귀사에 본 가맹계약서와 정보공개서 및 자료 일체를 반환할 것을 확약합니다.\n아울러 이를 위반할 경우에는 관련 법령에 따라 모든 법적인 책임을 지겠습니다.\n본인 성명 {{가맹점 사장님명}}  [[서명:을]]";
const TPL_DISCLOSURE = "가맹계약서 · 정보공개서 사전 제공 확인서\n\n【1】 가맹계약서, 정보공개서 수령날짜 확인서\n본인은 가맹본부 주식회사 푸름에프엔비로부터 안성깍뚜기 가맹계약서와 정보공개서(공정거래위원회 등록번호 20180013)를 아래 일자에 제공 받았습니다.\n수령일 : {{정보공개서 제공일}}\n제공 방법 : {{제공 방법}}\n※ 「가맹사업거래의 공정화에 관한 법률」에 따라 정보공개서를 제공받은 날부터 14일(변호사나 가맹거래사의 자문을 받은 경우 7일)이 지나기 전에는 가맹금을 받거나 가맹계약을 체결할 수 없습니다.\n본인 성명 {{성명}}  [[서명:을]]\n\n【2】 비밀유지 확약서\n본인은 가맹본부 주식회사 푸름에프엔비로부터 안성깍뚜기 가맹계약서와 정보공개서를 수령하는 경우에 주식회사 푸름에프엔비의 영업비밀, 기타 사업에 관한 자료와 정보 등을 무단으로 공개, 유출, 복사 또는 제3자에게 누설하지 않을 것이며, 본 계약이 성사되지 않을 경우 귀사에 본 가맹계약서와 정보공개서 및 자료 일체를 반환할 것을 확약합니다.\n아울러 이를 위반할 경우에는 관련 법령에 따라 모든 법적인 책임을 지겠습니다.\n본인 성명 {{성명}}  [[서명:을]]\n\n연 락 처 : {{을:연락처}}\n작성일 : {{정보공개서 제공일}}";
