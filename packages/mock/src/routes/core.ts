/**
 * 공통 화면 데이터: 로그인 사용자 · 메뉴 배지 · 알림 · 계정 · 매장 · 연동 · 수집기 · 캘린더 · 푸시 · AI 연결 · AI 사용량.
 * admin(본사 콘솔)의 shell · 헤더 · 계정(/settings) · 마이페이지(/me) · 매장 · 연동 · 캘린더 화면과
 * portal(점주 포털)의 로그인 사용자 · 알림이 여기서 읽는다.
 */
import { echo, del, get, patch, post, put, type Ctx, type Route } from '../core';
import {
  BRAND_STORES,
  HQ_PEOPLE,
  ME_HQ,
  ME_OWNER_STORE,
  STORES,
  addDays,
  ago,
  daysBetween,
  iso,
  pick,
  rand,
  rint,
  storeById,
  ymd,
  type DemoStore,
} from '../base';

// ── 타입 (화면 interface 를 옮겨 둠) ─────────────────────
type Access = 'NONE' | 'READ' | 'WRITE';

interface Me {
  user: {
    id: string;
    kind: 'OPERATOR' | 'HQ' | 'OWNER';
    name: string;
    email: string | null;
    username: string | null;
    hqRole: 'ADMIN' | 'STAFF' | null;
    canApprove: boolean;
    full?: boolean;
  };
  access: Record<string, Access>;
  stores: { id: string; code: string; name: string }[];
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

interface StoreRef {
  id: string;
  code: string;
  name: string;
}
interface UserRow {
  id: string;
  kind: 'OPERATOR' | 'HQ' | 'OWNER';
  name: string;
  email: string | null;
  username: string | null;
  phone: string | null;
  hqRole: 'ADMIN' | 'STAFF' | null;
  canApprove: boolean;
  active: boolean;
  lastLoginAt: string | null;
  permissions: Record<string, Access>;
  stores: StoreRef[];
}
interface AccountRequestRow {
  id: string;
  store: { id: string; name: string } | null;
  name: string;
  phone: string;
  status: 'open' | 'done' | 'rejected';
  createdAt: string;
}

type ConnStatus = 'unchecked' | 'connected' | 'login_failed' | 'expired' | 'revoked' | 'not_set';
interface Conn {
  id: string;
  kind: string;
  scope: string;
  storeName: string | null;
  username: string | null;
  hasPassword: boolean;
  hasToken: boolean;
  config: Record<string, string>;
  status: ConnStatus;
  message: string | null;
  checkedAt: string | null;
  updatedAt: string;
  linked?: { storeId: string; store: string; key: string; url: string }[];
}

interface CollectorStatus {
  configured: boolean;
  workers: { name: string; minutesAgo: number | null }[];
  queued: number;
  failed24h: number;
}

interface CalChoice {
  id: string;
  name: string;
  writable: boolean;
  primary: boolean;
  matched: boolean;
}
interface GStatus {
  canConnect: boolean;
  redirectUri: string;
  google: boolean;
  mode: 'oauth' | 'sa' | null;
  account: string | null;
  calendarId: string | null;
  calendars: CalChoice[];
  error: string | null;
}
interface CalEv {
  id: string;
  title: string;
  allDay: boolean;
  start: string;
  end: string;
  location: string | null;
  description: string | null;
  color: string | null;
  google: boolean;
  syncError: string | null;
}

interface AiConns {
  url: string | null;
  connections: { clientId: string; name: string; since: string; lastUsedAt: string | null }[];
}

interface Sum {
  n: number;
  input: number;
  output: number;
  cache: number;
  cacheWrite: number;
  usd: number;
  estimated: number;
}
interface Usage {
  days: number;
  today: string;
  krw: number;
  total: Sum;
  today_: Sum;
  month: Sum & { projectedUsd: number };
  byTask: (Sum & { key: string })[];
  byModel: (Sum & { key: string })[];
  byUser: (Sum & { key: string; name: string })[];
  byDay: { date: string; n: number; usd: number }[];
  avgSec: number | null;
  jobs: { done: number; failed: number; queued: number };
  limit: { n: number; last: string | null; pausedNow: boolean; until: string | null };
  lastLocal: string | null;
  tts?: { on: boolean; month: string; tiers: { tier: string; label: string; free: number; used: number }[] };
}

// ── 메뉴 키 (packages/shared/src/menus.ts HQ_MENUS 와 같은 순서) ──
const HQ_MENU_KEYS = [
  'dash', 'brief', 'ai', 'cal', 'stores', 'sales', 'logi', 'mkt', 'sv', 'notice',
  'open', 'contract', 'area', 'comp', 'acct', 'conn', 'approvals', 'routines', 'settings',
] as const;
const allAccess = (v: Access): Record<string, Access> => Object.fromEntries(HQ_MENU_KEYS.map((k) => [k, v]));

// ── 로그인 사용자 ─────────────────────────────────────
const OWNER_ID = 'u-ow-03';
const me = (ctx: Ctx): Me =>
  ctx.app === 'portal'
    ? {
        user: {
          id: OWNER_ID,
          kind: 'OWNER',
          name: ME_OWNER_STORE.ownerName,
          email: ME_OWNER_STORE.ownerEmail,
          username: 'owner03',
          hqRole: null,
          canApprove: false,
          full: false,
        },
        access: {},
        stores: [{ id: ME_OWNER_STORE.id, code: ME_OWNER_STORE.code, name: ME_OWNER_STORE.name }],
      }
    : {
        user: {
          id: ME_HQ.id,
          kind: 'HQ',
          name: ME_HQ.name,
          email: ME_HQ.email,
          username: null,
          hqRole: 'ADMIN',
          canApprove: true,
          full: true,
        },
        access: allAccess('WRITE'),
        stores: [],
      };

// ── 매장 ────────────────────────────────────────────────
/** 인스타 · 스레드 아이디 (영문) */
const HANDLE: Record<string, string> = {
  'st-01': 'ak_anseong', 'st-02': 'ggagdugi.official', 'st-03': 'ak_pyeongtaek_godeok', 'st-04': 'ak_dongtan_hosu',
  'st-05': 'ak_cheonan_buldang', 'st-06': 'ak_suwon_ingye', 'st-07': 'ak_yongin_giheung', 'st-08': 'ak_osan_segyo',
  'st-09': 'ak_cheongju_yullyang', 'st-10': 'ak_sejong_naseong', 'st-11': 'ak_bundang_jeongja', 'st-12': 'ak_daejeon_dunsan',
  'st-13': 'ak_asan_baebang', 'st-14': 'ak_icheon_jungri', 'st-15': 'ak_gwanggyo', 'st-16': 'ak_pangyo_station',
  'st-17': 'ak_songdo_central', 'st-18': 'ak_anjung', 'st-19': 'bada_seafood', 'st-20': 'hangyeol_logis',
};

type StoreOut = Omit<DemoStore, 'avgDaily' | 'links'> & {
  links: { place?: string; insta?: string; blog?: string; kakao?: string; threads?: string };
};
const toStore = (s: DemoStore): StoreOut => {
  const { avgDaily: _a, links, ...rest } = s;
  const h = HANDLE[s.id] ?? `ak_${s.id}`;
  return {
    ...rest,
    links: {
      ...links,
      insta: `https://www.instagram.com/${h}`,
      threads: `https://www.threads.com/@${h}`,
      kakao: `https://pf.kakao.com/_ak${s.id.replace('st-', '')}Xq`,
    },
  };
};
/** 화면에서 고친 매장 정보 (데모 서버가 켜져 있는 동안만) */
const storeEdits = new Map<string, Partial<StoreOut>>();
const createdStores: StoreOut[] = [];
const storeList = (): StoreOut[] => [...STORES.map((s) => ({ ...toStore(s), ...storeEdits.get(s.id) })), ...createdStores];

// ── 계정 ────────────────────────────────────────────────
const STAFF_PERMS: Record<string, Partial<Record<(typeof HQ_MENU_KEYS)[number], Access>>> = {
  'u-hq-02': { dash: 'WRITE', brief: 'WRITE', ai: 'WRITE', cal: 'WRITE', stores: 'WRITE', sales: 'WRITE', logi: 'WRITE', mkt: 'READ', sv: 'WRITE', notice: 'WRITE', open: 'READ', contract: 'READ', area: 'READ', comp: 'READ', acct: 'READ', conn: 'READ', approvals: 'WRITE', routines: 'READ', settings: 'NONE' },
  'u-hq-03': { dash: 'READ', brief: 'READ', ai: 'WRITE', cal: 'WRITE', stores: 'READ', sales: 'READ', logi: 'READ', mkt: 'NONE', sv: 'WRITE', notice: 'WRITE', open: 'WRITE', contract: 'READ', area: 'WRITE', comp: 'READ', acct: 'NONE', conn: 'NONE', approvals: 'READ', routines: 'NONE', settings: 'NONE' },
  'u-hq-04': { dash: 'READ', brief: 'READ', ai: 'WRITE', cal: 'READ', stores: 'READ', sales: 'READ', logi: 'NONE', mkt: 'WRITE', sv: 'NONE', notice: 'READ', open: 'NONE', contract: 'NONE', area: 'READ', comp: 'WRITE', acct: 'NONE', conn: 'WRITE', approvals: 'WRITE', routines: 'READ', settings: 'NONE' },
  'u-hq-05': { dash: 'READ', brief: 'READ', ai: 'READ', cal: 'READ', stores: 'READ', sales: 'READ', logi: 'WRITE', mkt: 'NONE', sv: 'READ', notice: 'READ', open: 'NONE', contract: 'NONE', area: 'NONE', comp: 'NONE', acct: 'READ', conn: 'WRITE', approvals: 'READ', routines: 'WRITE', settings: 'NONE' },
  'u-hq-06': { dash: 'READ', brief: 'READ', ai: 'READ', cal: 'READ', stores: 'READ', sales: 'WRITE', logi: 'READ', mkt: 'NONE', sv: 'NONE', notice: 'READ', open: 'READ', contract: 'WRITE', area: 'NONE', comp: 'NONE', acct: 'WRITE', conn: 'READ', approvals: 'READ', routines: 'NONE', settings: 'NONE' },
};
const hqPhone = (i: number) => `010-${4100 + i * 137}-${5200 + i * 311}`;

const operatorRows = (): UserRow[] => [
  {
    id: 'u-op-01',
    kind: 'OPERATOR',
    name: '더비서 운영',
    email: 'ops@example.com',
    username: 'thebesir.ops',
    phone: '010-3900-1204',
    hqRole: null,
    canApprove: true,
    active: true,
    lastLoginAt: ago(95),
    permissions: allAccess('WRITE'),
    stores: [],
  },
];
const hqRows = (): UserRow[] => [
  ...HQ_PEOPLE.map((p, i): UserRow => ({
    id: p.id,
    kind: 'HQ' as const,
    name: p.name,
    email: p.email,
    username: p.email.split('@')[0],
    phone: hqPhone(i),
    hqRole: p.hqRole,
    canApprove: p.hqRole === 'ADMIN' || p.id === 'u-hq-02' || p.id === 'u-hq-04',
    active: true,
    lastLoginAt: ago([4, 38, 210, 1440 + 75, 60 * 7, 2 * 1440 + 300][i]),
    permissions: p.hqRole === 'ADMIN' ? allAccess('WRITE') : { ...allAccess('NONE'), ...STAFF_PERMS[p.id] },
    stores: [],
  })),
  {
    id: 'u-hq-07',
    kind: 'HQ',
    name: '한도윤',
    email: 'doyoon@example.com',
    username: 'doyoon',
    phone: '010-7731-0482',
    hqRole: 'STAFF',
    canApprove: false,
    active: false,
    lastLoginAt: ago(60 * 24 * 47),
    permissions: { ...allAccess('READ'), settings: 'NONE', acct: 'NONE' },
    stores: [],
  },
];

const ref = (s: DemoStore): StoreRef => ({ id: s.id, code: s.code, name: s.name });
const ownerRows = (): UserRow[] =>
  BRAND_STORES.filter((s) => s.id !== 'st-02').map((s, i) => {
    const n = s.id.replace('st-', '');
    return {
      id: `u-ow-${n}`,
      kind: 'OWNER' as const,
      name: s.ownerName,
      email: s.ownerEmail,
      username: `owner${n}`,
      phone: s.ownerPhone,
      hqRole: null,
      canApprove: false,
      active: s.status !== 'CLOSED',
      // 오픈 준비 매장 점주는 아직 로그인 전
      lastLoginAt: s.status === 'PREPARING' ? null : s.status === 'CLOSED' ? ago(60 * 24 * 120) : ago(rint(s.id + 'login', 8, 60 * 24 * 6) + i),
      permissions: {},
      stores: s.id === 'st-01' ? [ref(STORES[0]), ref(STORES[1])] : [ref(s)],
    };
  });
const userList = (kind: string | null): UserRow[] =>
  kind === 'OPERATOR' ? operatorRows() : kind === 'OWNER' ? ownerRows() : kind === 'HQ' ? hqRows() : [...operatorRows(), ...hqRows(), ...ownerRows()];
const findUser = (id: string) => userList(null).find((u) => u.id === id) ?? hqRows()[1];

const ACCOUNT_REQUESTS = (): AccountRequestRow[] => [
  { id: 'ar-01', store: { id: 'st-16', name: STORES[15].name }, name: STORES[15].ownerName, phone: STORES[15].ownerPhone, status: 'open', createdAt: ago(42) },
  { id: 'ar-02', store: { id: 'st-17', name: STORES[16].name }, name: STORES[16].ownerName, phone: STORES[16].ownerPhone, status: 'open', createdAt: ago(60 * 5 + 12) },
  { id: 'ar-03', store: { id: 'st-11', name: STORES[10].name }, name: '한지원 (매니저)', phone: '010-5521-3087', status: 'open', createdAt: ago(60 * 26) },
  { id: 'ar-04', store: { id: 'st-07', name: STORES[6].name }, name: STORES[6].ownerName, phone: STORES[6].ownerPhone, status: 'done', createdAt: ago(60 * 24 * 3 + 40) },
  { id: 'ar-05', store: { id: 'st-13', name: STORES[12].name }, name: STORES[12].ownerName, phone: STORES[12].ownerPhone, status: 'done', createdAt: ago(60 * 24 * 6) },
  { id: 'ar-06', store: null, name: '김민성', phone: '010-8412-6650', status: 'rejected', createdAt: ago(60 * 24 * 8 + 300) },
  { id: 'ar-07', store: { id: 'st-05', name: STORES[4].name }, name: STORES[4].ownerName, phone: STORES[4].ownerPhone, status: 'done', createdAt: ago(60 * 24 * 12) },
  { id: 'ar-08', store: { id: 'st-18', name: STORES[17].name }, name: STORES[17].ownerName, phone: STORES[17].ownerPhone, status: 'rejected', createdAt: ago(60 * 24 * 19) },
];
const reqStatus = new Map<string, AccountRequestRow['status']>();

// ── 알림 ────────────────────────────────────────────────
const readIds = new Set<string>();
const ADMIN_NOTES: Omit<NotificationItem, 'readAt'>[] = [
  { id: 'nt-a01', kind: 'order.new', title: '평택고덕점 발주가 들어왔어요', body: '쭈꾸미 원팩 12팩 · 삼겹 슬라이스 6팩 외 4품목 · 41만 2,000원', link: '/logi', createdAt: ago(6) },
  { id: 'nt-a02', kind: 'review', title: '답글을 기다리는 네이버 리뷰 5건', body: '동탄호수점 2건 · 분당정자점 2건 · 안성본점 1건 (별점 3점 이하 1건)', link: '/mkt/reply', createdAt: ago(24) },
  { id: 'nt-a03', kind: 'request.new', title: '천안불당점 점주 요청', body: '“주말 쭈꾸미 원팩 추가 발주 가능할까요? 토요일 단체 예약이 있어요.”', link: '/notice', createdAt: ago(51) },
  { id: 'nt-a04', kind: 'lead.inquiry', title: '새 창업 문의 · 청주 오창', body: '오창과학산업단지 상가 1층 40평 · 투자 가능 금액 2억 원대', link: '/open', createdAt: ago(95) },
  { id: 'nt-a05', kind: 'notice.disagree', title: '필수품목 협의: 반대 의견 1건', body: '대전둔산점이 “콩나물 필수품목 지정”에 반대 의견을 남겼어요', link: '/notice', createdAt: ago(60 * 3 + 10) },
  { id: 'nt-a06', kind: 'contract.expiry', title: '가맹계약 만료 90일 전', body: '동탄호수점 계약이 3개월 뒤 끝나요. 재계약 일정을 잡아 주세요', link: '/contract', createdAt: ago(60 * 5) },
  { id: 'nt-a07', kind: 'routine.failed', title: '루틴 실패: 키움POS 매출 수집', body: '세종나성점 로그인 실패 · 비밀번호가 바뀌었는지 확인해 주세요', link: '/routines', createdAt: ago(60 * 7 + 20) },
  { id: 'nt-a08', kind: 'collector.login', title: '맥미니 네이버 로그인이 풀렸어요', body: '본사 스마트플레이스 계정 · 연동 › 계정 · 로그인에서 다시 로그인해 주세요', link: '/conn', createdAt: ago(60 * 9) },
  { id: 'nt-a09', kind: 'review.reply.failed', title: '리뷰 답글 등록 실패 1건', body: '수원인계점 리뷰 답글을 올리지 못했어요 (네이버 일시 오류)', link: '/mkt/reply', createdAt: ago(60 * 13) },
  { id: 'nt-a10', kind: 'royalty.ready', title: '12월 로열티 청구서가 준비됐어요', body: '가맹 13개 매장 · 합계 1,847만 원 · 승인 후 발송돼요', link: '/acct', createdAt: ago(60 * 20) },
  { id: 'nt-a11', kind: 'order.cancel', title: '오산세교점 발주 취소', body: '마감 전 점주 취소 · 깍두기 10kg 2박스', link: '/logi', createdAt: ago(60 * 26) },
  { id: 'nt-a12', kind: 'calendar', title: '오늘 일정 2건', body: '14:00 평택고덕점 정기 점검 · 16:30 신메뉴 시식회', link: '/cal', createdAt: ago(60 * 30) },
  { id: 'nt-a13', kind: 'openub.comp', title: '주변 경쟁점 변화', body: '광교중앙점 반경 500m 안에 쭈꾸미 전문점 1곳이 새로 열었어요', link: '/comp', createdAt: ago(60 * 24 * 2 + 90) },
  { id: 'nt-a14', kind: 'billing.issued', title: '11월 물류 대금 청구 완료', body: '15개 매장 · 합계 1억 2,430만 원', link: '/acct', createdAt: ago(60 * 24 * 4) },
];
/** 처음부터 읽은 것으로 둘 알림 (안 읽음 · 읽음 모양이 둘 다 보이게) */
const PRE_READ = new Set(['nt-a08', 'nt-a10', 'nt-a11', 'nt-a12', 'nt-a13', 'nt-a14']);
/** 본사 알림 (점주 포털 알림은 다른 파일) */
const notes = (): NotificationItem[] =>
  ADMIN_NOTES.map((n) => ({
    ...n,
    readAt: PRE_READ.has(n.id) ? new Date(new Date(n.createdAt).getTime() + 20 * 60_000).toISOString() : readIds.has(n.id) ? ago(0) : null,
  }));

// ── 연동 계정 ───────────────────────────────────────────
const sName = (id: string) => (id === 'hq' ? null : storeById(id).name);
const C = (
  id: string,
  kind: string,
  scope: string,
  username: string,
  status: ConnStatus,
  message: string,
  minsAgo: number,
  extra: Partial<Conn> = {},
): Conn => ({
  id,
  kind,
  scope,
  storeName: sName(scope),
  username,
  hasPassword: true,
  hasToken: false,
  config: {},
  status,
  message,
  checkedAt: ago(minsAgo),
  updatedAt: ago(minsAgo + 60 * 24 * rint(id, 2, 40)),
  ...extra,
});
const CONNS: Conn[] = [
  // 본사 계정
  C('cn-01', 'kiwoom_pos', 'hq', 'akhq_kiwoom', 'connected', '어제 매출 7개 매장 수집 완료', 35, { config: { companyCode: 'AK2019' } }),
  C('cn-02', 'jette', 'hq', 'anseong_hq', 'connected', '발주 3일치 맞춤 완료 · 15개 매장', 22),
  C('cn-03', 'naver_place', 'hq', 'ak_hq_place', 'connected', '리뷰 수집 13:00 · 새 리뷰 9건', 70),
  C('cn-04', 'naver_place_admin', 'hq', 'ak_hq_admin', 'expired', '로그인 유지가 끝났어요 · 다시 로그인해 주세요', 60 * 9),
  C('cn-05', 'naver_blog', 'hq', 'ak_brand_blog', 'connected', '최근 게시 12/16 · 이번 달 6건', 60 * 4),
  C('cn-06', 'instagram', 'hq', 'ggagdugi.official', 'connected', '페이스북 토큰 · 인스타 계정 4개 연결 · 58일 남음', 60 * 2, {
    hasToken: true,
    config: { handles: 'ggagdugi.official,ak_anseong,ak_dongtan_hosu,ak_bundang_jeongja' },
  }),
  C('cn-07', 'threads', 'hq', 'ggagdugi.official', 'connected', '토큰 확인 · 41일 남음', 60 * 2 + 5, { hasPassword: false, hasToken: true }),
  C('cn-08', 'kakao_channel', 'hq', 'ak_kakao_admin', 'connected', '채널 친구 3,482명', 60 * 6),
  C('cn-09', 'google', 'hq', 'ak.hq.calendar@example.com', 'connected', '캘린더 · 시트 연결됨', 60 * 12),
  C('cn-10', 'littly', 'hq', 'ak_littly', 'unchecked', '저장만 했어요 · 다음 수집 때 확인해요', 60 * 30),
  C('cn-11', 'openub', 'hq', '010-3900-1204', 'connected', '오픈업 로그인 · 7시간 남음', 60, { hasPassword: false, config: { name: '더비서 운영' } }),
  // 매장 POS
  C('cn-12', 'okpos', 'st-02', 'ak_gongdo', 'connected', '어제 매출 412만 원 수집', 40, { config: { site: 'kis' } }),
  C('cn-13', 'okpos', 'st-04', 'ak_dongtan', 'connected', '어제 매출 455만 원 수집', 41, { config: { site: 'kis' } }),
  C('cn-14', 'okpos', 'st-06', 'ak_ingye', 'login_failed', '아이디 또는 비밀번호가 맞지 않아요', 60 * 7 + 20, { config: { site: 'nice' } }),
  C('cn-15', 'okpos', 'st-08', 'ak_segyo', 'connected', '어제 매출 287만 원 수집', 43, { config: { site: 'nice' } }),
  C('cn-16', 'okpos', 'st-12', 'ak_dunsan', 'unchecked', '저장만 했어요 · 다음 수집 때 확인해요', 60 * 2),
  C('cn-17', 'kiwoom_pos', 'st-03', 'ak_godeok', 'connected', '어제 매출 388만 원 수집 (매장 계정)', 38, { config: { companyCode: 'AK2019', storeCode: '0003' } }),
  C('cn-18', 'kiwoom_pos', 'st-10', 'ak_naseong', 'login_failed', '키움 로그인 실패 · 비밀번호가 바뀌었는지 확인해 주세요', 60 * 7 + 22, { config: { companyCode: 'AK2019', storeCode: '0010' } }),
  C('cn-19', 'pos_api', 'st-14', '포스뱅크', 'connected', 'API 응답 정상 · 어제 매출 수집', 50, { config: { url: 'https://api.posbank.example.com/v2/sales' } }),
  // 매장 리뷰 · SNS · 물류
  C('cn-20', 'naver_place', 'st-01', 'ak_anseong_place', 'connected', '리뷰 답글 등록 가능', 80),
  C('cn-21', 'naver_place', 'st-04', 'ak_dongtan_place', 'connected', '리뷰 답글 등록 가능', 82),
  C('cn-22', 'naver_place', 'st-11', 'ak_jeongja_place', 'expired', '로그인 유지가 끝났어요', 60 * 20),
  C('cn-23', 'naver_place', 'st-05', 'ak_buldang_place', 'revoked', '점주가 비밀번호를 바꿔 연동이 해제됐어요', 60 * 24 * 2),
  C('cn-24', 'instagram', 'st-03', 'ak_pyeongtaek_godeok', 'connected', '토큰 확인 · 52일 남음', 60 * 3, { hasPassword: false, hasToken: true }),
  C('cn-25', 'instagram', 'st-05', 'ak_cheonan_buldang', 'connected', '맥미니 로그인으로 댓글 수집', 60 * 5),
  C('cn-26', 'instagram', 'st-07', 'ak_yongin_giheung', 'expired', '토큰이 만료됐어요 · 새 토큰을 붙여 넣어 주세요', 60 * 24, { hasPassword: false, hasToken: true }),
  C('cn-27', 'threads', 'st-03', 'ak_pyeongtaek_godeok', 'connected', '토큰 확인 · 33일 남음', 60 * 3 + 2, { hasPassword: false, hasToken: true }),
  C('cn-28', 'kakao_channel', 'st-01', 'ak_anseong_kakao', 'connected', '채널 친구 1,204명', 60 * 6 + 3),
  C('cn-29', 'kakao_channel', 'st-09', 'ak_yullyang_kakao', 'not_set', '채널 관리자 초대를 기다리는 중', 60 * 24 * 3),
  C('cn-30', 'jette', 'st-03', 'ak_godeok_jette', 'connected', '점주 앱 발주 자동 입력 켜짐', 60 * 2 + 30),
  C('cn-31', 'jette', 'st-13', 'ak_baebang_jette', 'login_failed', '제때 로그인 실패 · 비밀번호 확인 필요', 60 * 5 + 10),
];
const connFromBody = (b: Partial<Conn> & { password?: string; accessToken?: string }, prev?: Conn): Conn => {
  const scope = b.scope ?? prev?.scope ?? 'hq';
  return {
    id: prev?.id ?? `cn-${Date.now().toString(36)}`,
    kind: b.kind ?? prev?.kind ?? 'okpos',
    scope,
    storeName: sName(scope),
    username: b.username ?? prev?.username ?? 'demo_user',
    hasPassword: !!b.password || !!prev?.hasPassword,
    hasToken: !!b.accessToken || !!prev?.hasToken,
    config: b.config ?? prev?.config ?? {},
    status: 'unchecked',
    message: '저장만 했어요 · 다음 수집 때 확인해요',
    checkedAt: ago(0),
    updatedAt: ago(0),
  };
};
const tokenResult = (b: { kind?: string; scope?: string }): Conn => {
  const scope = b.scope ?? 'hq';
  const s = scope === 'hq' ? null : storeById(scope);
  const h = s ? HANDLE[s.id] : 'ggagdugi.official';
  const prev = CONNS.find((c) => c.scope === scope && c.kind === (b.kind ?? 'instagram'));
  return {
    ...(prev ?? connFromBody({ kind: b.kind, scope, username: h })),
    hasToken: true,
    status: 'connected',
    message: `토큰을 확인했어요 · @${h} 연결 · 60일 남음`,
    checkedAt: ago(0),
    updatedAt: ago(0),
    linked: s ? [{ storeId: s.id, store: s.name, key: b.kind === 'threads' ? 'threads' : 'insta', url: `https://www.instagram.com/${h}` }] : [],
  };
};

// ── 작업(job) ──────────────────────────────────────────
const jobId = (p: string) => `${p}-${Date.now().toString(36)}`;
/** 오픈업 로그인: 처음 물으면 인증번호 기다리는 중, 인증번호를 넣으면 완료 */
const openubCodeSent = new Set<string>();

// ── 캘린더 ──────────────────────────────────────────────
const CAL_ID = 'ak-brand-hq@group.calendar.google.com';
const CALENDARS: CalChoice[] = [
  { id: CAL_ID, name: '안성깍두기 본사', writable: true, primary: false, matched: true },
  { id: 'ak.hq.calendar@example.com', name: 'ak.hq.calendar@example.com', writable: true, primary: true, matched: false },
  { id: 'ak-open-team@group.calendar.google.com', name: '가맹 개설팀', writable: true, primary: false, matched: false },
  { id: 'ko.south_korea#holiday@group.v.calendar.google.com', name: '대한민국의 휴일', writable: false, primary: false, matched: false },
];
let gState: { google: boolean; calendarId: string | null } = { google: true, calendarId: CAL_ID };
const gStatus = (): GStatus => ({
  canConnect: true,
  redirectUri: 'https://admin.example.com/cal/google',
  google: gState.google,
  mode: gState.google ? 'oauth' : null,
  account: gState.google ? 'ak.hq.calendar@example.com' : null,
  calendarId: gState.calendarId,
  calendars: gState.google ? CALENDARS : [],
  error: null,
});

const T = (d: string, hh: number, mm = 0) => `${d}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
const TIMED: [string, string, string, number, number, number][] = [
  // 제목, 장소, 설명, 시, 분, 길이(분)
  ['슈퍼바이저 매장 방문', '수원인계점', 'QSC 점검표 · 주방 위생 · 신메뉴 조리 확인', 14, 0, 90],
  ['쭈꾸미 납품 단가 협의', '바다수산 보령 사무실', '1분기 단가 · 원팩 규격 변경 논의', 11, 0, 60],
  ['창업 상담', '본사 2층 회의실', '청주 오창 상가 문의 고객 · 정보공개서 전달', 15, 30, 60],
  ['인스타 촬영', '안성본점', '신메뉴 쭈꾸미 크림치즈 릴스 · 사진 20컷', 10, 30, 120],
  ['물류 차량 배차 점검', '한결물류 이천센터', '연말 물량 대비 냉동 차량 1대 추가', 9, 30, 60],
  ['가맹 계약 상담', '평택고덕점', '재계약 조건 · 로열티 정률 유지', 16, 0, 60],
  ['세무사 미팅', '본사 2층 회의실', '4분기 부가세 신고 자료', 13, 30, 60],
  ['점주 간담회', '본사 교육장', '권역별 점주 12명 · 겨울 매출 대책', 17, 0, 120],
  ['오픈 준비 점검', '판교역점', '인테리어 마감 · 주방 설비 입고 확인', 10, 0, 120],
  ['신규 직원 교육', '안성본점', '조리 교육 2일차 · 쭈꾸미 손질과 양념 비율', 14, 30, 180],
];
const ALLDAY: [string, string, string, number][] = [
  ['수산물 박람회 (부산 벡스코)', '부산 벡스코', '쭈꾸미 산지 업체 미팅 · 부스 B-21', 3],
  ['송도센트럴점 인테리어 공사', '송도센트럴점', '목공 · 전기 · 주방 덕트', 4],
  ['대표 출장 (제주)', '제주', '제주 가맹 문의 현장 확인', 2],
  ['위생 점검 주간', '전 매장', '권역별 순회 · 점검표 사진 필수', 5],
  ['로열티 입금 확인', '', '가맹 13개 매장 입금 대조', 1],
];
const COLORS = ['', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];

const calEdits = new Map<string, CalEv | null>();
const created: CalEv[] = [];
const eventsFor = (from: string, to: string): CalEv[] => {
  const out: CalEv[] = [];
  const td = ymd();
  // 여러 날 이어지는 종일 일정은 시작일이 범위 앞에 있어도 보이게 앞 5일부터
  for (const d of daysBetween(addDays(from, -5), to)) {
    const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
    if (dow === 1 && d >= from) {
      out.push({ id: `ev-${d}-w`, title: '주간 운영 회의', allDay: false, start: T(d, 10), end: T(d, 11), location: '본사 2층 회의실', description: '지난주 매출 · 발주 · 리뷰 현황 공유, 이번 주 점검 일정', color: '9', google: true, syncError: null });
    }
    if (d === td) {
      out.push({ id: `ev-${d}-t1`, title: '평택고덕점 정기 점검', allDay: false, start: T(d, 14), end: T(d, 15, 30), location: '평택고덕점', description: 'QSC 점검 · 지난달 개선 요청 2건 확인', color: '2', google: true, syncError: null });
      out.push({ id: `ev-${d}-t2`, title: '신메뉴 시식회', allDay: false, start: T(d, 16, 30), end: T(d, 18), location: '본사 교육장', description: '쭈꾸미 크림치즈 · 직원 8명 · 점주 3명 참석', color: '6', google: false, syncError: '구글 캘린더 권한이 없어 넣지 못했어요' });
      continue;
    }
    const r = rand(`cal${d}`);
    if (r < 0.12) {
      const [title, loc, desc, len] = pick(`cala${d}`, ALLDAY);
      out.push({ id: `ev-${d}-a`, title, allDay: true, start: d, end: addDays(d, len - 1), location: loc || '본사', description: desc, color: pick(`calc${d}`, ['3', '5', '11', '10']), google: true, syncError: null });
    }
    if (d < from) continue;
    if (dow === 0) continue;
    // 이번 주(오늘 ~ 6일 뒤)는 날마다 일정이 있게
    const n0 = r < 0.35 ? 0 : r < 0.75 ? 1 : 2;
    const n = d > td && d <= addDays(td, 6) ? Math.max(1, n0) : n0;
    for (let i = 0; i < n; i++) {
      const [title, loc, desc, hh, mm, len] = pick(`calt${d}${i}`, TIMED);
      const h2 = hh + i * 3 > 19 ? hh : hh + i * 3;
      const endMin = h2 * 60 + mm + len;
      out.push({
        id: `ev-${d}-${i}`,
        title,
        allDay: false,
        start: T(d, h2, mm),
        end: T(d, Math.floor(endMin / 60), endMin % 60),
        location: loc,
        description: desc,
        color: pick(`calc${d}${i}`, COLORS),
        google: rand(`calg${d}${i}`) > 0.15,
        syncError: null,
      });
    }
  }
  const inRange = (e: CalEv) => e.start.slice(0, 10) <= to && e.end.slice(0, 10) >= from;
  return [...out.filter((e) => !calEdits.has(e.id)), ...[...calEdits.values()].filter((e): e is CalEv => !!e), ...created].filter(inRange);
};
const evFromBody = (id: string, b: Partial<CalEv>): CalEv => {
  const allDay = !!b.allDay;
  const norm = (s: string | undefined, fb: string) => (!s ? fb : allDay ? s.slice(0, 10) : s.slice(0, 16));
  return {
    id,
    title: b.title || '새 일정',
    allDay,
    start: norm(b.start, allDay ? ymd() : T(ymd(), 10)),
    end: norm(b.end, allDay ? ymd() : T(ymd(), 11)),
    location: b.location || '본사',
    description: b.description || '데모에서 만든 일정',
    color: b.color ?? '7',
    google: gState.google,
    syncError: null,
  };
};

// ── AI 사용량 ───────────────────────────────────────────
const sum = (seed: string, n: number): Sum => {
  const input = n * rint(seed + 'i', 1800, 3200);
  const output = n * rint(seed + 'o', 350, 900);
  const cache = n * rint(seed + 'c', 9000, 22000);
  const cacheWrite = n * rint(seed + 'w', 800, 2600);
  const usd = Math.round((input * 3 + output * 15 + cache * 0.3 + cacheWrite * 3.75) / 10_000) / 100;
  return { n, input, output, cache, cacheWrite, usd, estimated: Math.round(n * 0.08) };
};
const usage = (ctx: Ctx): Usage => {
  const days = Math.max(1, Math.min(365, Number(ctx.query.get('days')) || 30));
  const td = ymd();
  const byDay = daysBetween(addDays(td, -(days - 1)), td).map((date) => {
    const n = rint(`ud${date}`, 38, 140);
    return { date, n, usd: sum(`ud${date}`, n).usd };
  });
  const N = byDay.reduce((a, x) => a + x.n, 0);
  const total = sum(`ut${days}`, N);
  const split = <K extends string>(keys: readonly K[], weights: readonly number[], p: string) =>
    keys.map((key, i) => ({ key, ...sum(p + key, Math.max(1, Math.round(N * weights[i]))) }));
  const monthN = byDay.filter((x) => x.date.slice(0, 7) === td.slice(0, 7)).reduce((a, x) => a + x.n, 0) || byDay[byDay.length - 1].n;
  const month = sum('um', monthN);
  const dayOfMonth = Number(td.slice(8, 10));
  const users = HQ_PEOPLE.slice(0, 5);
  return {
    days,
    today: td,
    krw: 1385,
    total,
    today_: sum('utd', byDay[byDay.length - 1].n),
    month: { ...month, projectedUsd: Math.round((month.usd / dayOfMonth) * 31 * 100) / 100 },
    byTask: split(
      ['chat', 'office', 'consult', 'review.reply-draft', 'comment.reply-draft', 'review.analysis', 'briefing.summary', 'report.summary', 'post.caption'] as const,
      [0.27, 0.16, 0.09, 0.18, 0.08, 0.06, 0.07, 0.04, 0.05],
      'ubt',
    ),
    byModel: split(['claude-sonnet-4-5', 'claude-opus-4-1', 'claude-haiku-4-5'] as const, [0.62, 0.11, 0.27], 'ubm'),
    byUser: users.map((p, i) => ({ key: p.id, name: p.name, ...sum(`ubu${p.id}`, Math.max(1, Math.round(N * [0.38, 0.24, 0.16, 0.14, 0.08][i]))) })),
    byDay,
    avgSec: 14,
    jobs: { done: N - 23, failed: 23, queued: 3 },
    limit: { n: 2, last: ago(60 * 26), pausedNow: false, until: ago(60 * 21) },
    lastLocal: ago(3),
    tts: {
      on: true,
      month: td.slice(0, 7),
      tiers: [
        { tier: 'chirp3-hd', label: 'Chirp 3 HD (자연스러운 목소리)', free: 1_000_000, used: 642_300 },
        { tier: 'neural2', label: 'Neural2', free: 1_000_000, used: 118_900 },
        { tier: 'standard', label: '기본 목소리', free: 4_000_000, used: 35_200 },
      ],
    },
  };
};

// ── 경로 ────────────────────────────────────────────────
export const routes: Route[] = [
  // 로그인 사용자 · 내 계정
  get('auth/me', me),
  post('auth/password', () => undefined),
  post('account/delete-request', () => undefined),

  // 메뉴 배지 (0 이 아닌 값만)
  get('badges', { approvals: 7, mkt: 23, notice: 4, sv: 3, open: 5, logi: 2, routines: 1, settings: 3 }),

  // 알림
  get('notifications', notes),
  post('notifications/read', (ctx: Ctx) => {
    const ids: string[] | undefined = ctx.body?.ids;
    for (const n of ADMIN_NOTES) if (!ids || ids.includes(n.id)) readIds.add(n.id);
    return undefined;
  }),

  // 푸시
  put('push/devices', { ok: true }),
  post('push/devices/remove', () => undefined),
  post('push/test', { ios: true, android: true, devices: 2 }),

  // 계정
  get('users', (ctx: Ctx) => userList(ctx.query.get('kind'))),
  post('users/hq', (ctx: Ctx): UserRow => ({
    id: `u-hq-${Date.now().toString(36)}`,
    kind: ctx.body?.hqRole === 'OPERATOR' ? 'OPERATOR' : 'HQ',
    name: ctx.body?.name || '새 직원',
    email: ctx.body?.email || 'new@example.com',
    username: String(ctx.body?.email || 'new').split('@')[0],
    phone: '010-0000-0000',
    hqRole: ctx.body?.hqRole === 'ADMIN' ? 'ADMIN' : 'STAFF',
    canApprove: false,
    active: true,
    lastLoginAt: null,
    permissions: allAccess('READ'),
    stores: [],
  })),
  post('users/owner', (ctx: Ctx): UserRow => {
    const ids: string[] = ctx.body?.storeIds ?? [];
    return {
      id: `u-ow-${Date.now().toString(36)}`,
      kind: 'OWNER',
      name: ctx.body?.name || '새 점주',
      email: null,
      username: ctx.body?.username || 'newowner',
      phone: ctx.body?.phone || '010-0000-0000',
      hqRole: null,
      canApprove: false,
      active: true,
      lastLoginAt: null,
      permissions: {},
      stores: ids.map((id) => ref(storeById(id))),
    };
  }),
  patch('users/:id', (ctx: Ctx) => ({ ...findUser(ctx.params.id), ...ctx.body })),
  put('users/:id/permissions', (ctx: Ctx) => ({ ...findUser(ctx.params.id), permissions: ctx.body?.permissions ?? ctx.body })),
  post('users/:id/password', () => undefined),
  put('users/:id/stores', (ctx: Ctx) => ({ ...findUser(ctx.params.id), stores: ((ctx.body?.storeIds ?? []) as string[]).map((id) => ref(storeById(id))) })),

  // 점주 계정 요청
  get('account-requests', () => ACCOUNT_REQUESTS().map((r) => ({ ...r, status: reqStatus.get(r.id) ?? r.status }))),
  patch('account-requests/:id', (ctx: Ctx) => {
    if (ctx.body?.status) reqStatus.set(ctx.params.id, ctx.body.status);
    return echo(ctx);
  }),
  post('account-requests/:id/issue', (ctx: Ctx) => {
    const r = ACCOUNT_REQUESTS().find((x) => x.id === ctx.params.id) ?? ACCOUNT_REQUESTS()[0];
    reqStatus.set(r.id, 'done');
    const n = r.store?.id.replace('st-', '') ?? '99';
    return {
      username: ctx.body?.username || `owner${n}`,
      password: `ak${rint(r.id + 'pw', 1000, 9999)}!${pick(r.id, ['qx', 'mz', 'tr', 'pd'])}`,
      name: r.name,
      storeName: r.store?.name ?? '안성깍두기',
      created: r.id !== 'ar-04',
    };
  }),

  // 매장
  get('stores', () => storeList()),
  get('stores/:id', (ctx: Ctx) => storeList().find((s) => s.id === ctx.params.id) ?? toStore(STORES[0])),
  post('stores', (ctx: Ctx) => {
    const n = 21 + createdStores.length;
    const s: StoreOut = {
      ...toStore(STORES[15]),
      id: `st-${n}`,
      code: `AK${String(n).padStart(3, '0')}`,
      status: 'PREPARING',
      ...ctx.body,
    };
    createdStores.push(s);
    return s;
  }),
  patch('stores/:id', (ctx: Ctx) => {
    storeEdits.set(ctx.params.id, { ...storeEdits.get(ctx.params.id), ...ctx.body });
    return storeList().find((s) => s.id === ctx.params.id) ?? echo(ctx);
  }),

  // 연동 계정
  get('connections', () => CONNS),
  put('connections', (ctx: Ctx) => connFromBody(ctx.body ?? {}, CONNS.find((c) => c.kind === ctx.body?.kind && c.scope === ctx.body?.scope))),
  post('connections', (ctx: Ctx) => connFromBody(ctx.body ?? {}, CONNS.find((c) => c.kind === ctx.body?.kind && c.scope === ctx.body?.scope))),
  put('connections/token', (ctx: Ctx) => tokenResult(ctx.body ?? {})),
  put('connections/token/recheck', (ctx: Ctx) => tokenResult(ctx.body ?? {})),
  del('connections/:id', () => undefined),

  // 수집 작업
  post('pos/collect', () => ({ ok: true, jobId: jobId('pos') })),
  post('jette/collect', () => ({ ok: true, jobId: jobId('jette') })),
  get('collector/status', (): CollectorStatus => ({
    configured: true,
    workers: [
      { name: 'macmini-collector', minutesAgo: 2 },
      { name: 'macmini-browser', minutesAgo: 6 },
      { name: 'macmini-ai', minutesAgo: 1 },
    ],
    queued: 2,
    failed24h: 1,
  })),
  get('collector/profiles', () => ({
    alive: true,
    profiles: ['naver/hq', 'naver/st-01', 'naver/st-04', 'instagram/hq', 'instagram/st-05'],
  })),
  post('collector/login', () => ({ jobId: jobId('login') })),
  get('collector/login/:jobId', () => ({ status: 'DONE', error: null, result: { already: false } })),
  post('collector/openub/login', () => ({ jobId: jobId('openub') })),
  get('collector/openub/login/:jobId', (ctx: Ctx) =>
    openubCodeSent.has(ctx.params.jobId)
      ? { status: 'DONE', error: null, waitingCode: false, question: null }
      : { status: 'RUNNING', error: null, waitingCode: true, question: '휴대폰(카카오톡 · 문자)으로 받은 인증번호 6자리를 넣어 주세요' },
  ),
  post('collector/openub/login/:jobId/code', (ctx: Ctx) => {
    openubCodeSent.add(ctx.params.jobId);
    return { ok: true };
  }),
  get('files/status', { enabled: true }),

  // 캘린더
  get('calendar/status', gStatus),
  get('calendar/google/auth-url', () => ({ url: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/cal/google?code=demo-code&state=demo-state` })),
  post('calendar/google/connect', () => {
    gState = { google: true, calendarId: CAL_ID };
    return { account: 'ak.hq.calendar@example.com', calendarId: CAL_ID };
  }),
  put('calendar/google', (ctx: Ctx) => {
    gState = { google: true, calendarId: ctx.body?.id || CAL_ID };
    return gStatus();
  }),
  del('calendar/google', () => {
    gState = { google: false, calendarId: null };
    return gStatus();
  }),
  get('calendar/events', (ctx: Ctx) => {
    const td = ymd();
    const from = ctx.query.get('from') || addDays(td, -14);
    const to = ctx.query.get('to') || addDays(td, 45);
    return { google: gState.google, warning: '대한민국의 휴일 캘린더는 읽기 전용이라 일정을 넣을 수 없어요', events: eventsFor(from, to) };
  }),
  post('calendar/events', (ctx: Ctx) => {
    const e = evFromBody(`ev-new-${Date.now().toString(36)}`, ctx.body ?? {});
    created.push(e);
    return e;
  }),
  patch('calendar/events/:id', (ctx: Ctx) => {
    const e = evFromBody(ctx.params.id, ctx.body ?? {});
    const i = created.findIndex((x) => x.id === e.id);
    if (i >= 0) created[i] = e;
    else calEdits.set(e.id, e);
    return e;
  }),
  del('calendar/events/:id', (ctx: Ctx) => {
    const i = created.findIndex((x) => x.id === ctx.params.id);
    if (i >= 0) created.splice(i, 1);
    else calEdits.set(ctx.params.id, null);
    return undefined;
  }),

  // AI 연결 · 사용량
  get('ai/connections', (): AiConns => ({
    url: 'https://mcp.example.com/anseong/mcp',
    connections: [
      { clientId: 'claude-ai-hq', name: 'Claude (브랜드 계정)', since: iso(-41, 15, 20), lastUsedAt: ago(35) },
      { clientId: 'chatgpt-hq', name: 'ChatGPT (브랜드 계정)', since: iso(-18, 10, 5), lastUsedAt: ago(60 * 26) },
      { clientId: 'claude-desktop-ceo', name: 'Claude 데스크톱 (대표 맥북)', since: iso(-6, 21, 40), lastUsedAt: null },
    ],
  })),
  del('ai/connections/:clientId', () => undefined),
  get('ai/usage', usage),
];
