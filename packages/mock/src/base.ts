/**
 * 여러 화면이 함께 쓰는 데모 기본 데이터: 날짜 도우미, 그림 주소, 매장, 사람, 메뉴.
 * 모든 날짜는 "오늘"(한국 시간) 기준으로 만들어서 언제 열어도 최근 데이터처럼 보인다.
 * 이름 · 전화번호 · 사업자번호는 모두 지어낸 값이다.
 */

// ── 날짜 ────────────────────────────────────────────────
const KST = 9 * 3_600_000;
/** 한국 시간 오늘 00:00 의 UTC 시각(ms) */
const todayStart = () => {
  const n = Date.now() + KST;
  return n - (n % 86_400_000) - KST;
};
const pad = (n: number) => String(n).padStart(2, '0');

/** 오늘에서 offset 일 떨어진 날 YYYY-MM-DD */
export const ymd = (offset = 0) => new Date(todayStart() + KST + offset * 86_400_000).toISOString().slice(0, 10);
/** 이번 달에서 offset 달 떨어진 달 YYYY-MM */
export const ym = (offset = 0) => {
  const [y, m] = ymd().split('-').map(Number);
  const t = y * 12 + (m - 1) + offset;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
};
/** 오늘에서 offset 일 떨어진 날 hh:mm (한국 시간) 의 ISO 시각 */
export const iso = (offset = 0, hh = 10, mm = 0) =>
  new Date(todayStart() + offset * 86_400_000 + (hh * 60 + mm) * 60_000).toISOString();
/** 지금에서 분 단위로 앞뒤 ISO 시각 */
export const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
export const addYm = (s: string, n: number) => {
  const [y, m] = s.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
};
export const addDays = (s: string, n: number) => {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const lastDay = (s: string) => {
  const [y, m] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
/** from ~ to (YYYY-MM-DD) 사이 날짜들 */
export const daysBetween = (from: string, to: string) => {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < 800; d = addDays(d, 1)) out.push(d);
  return out;
};
/** from ~ to (YYYY-MM) 사이 달들 */
export const monthsBetween = (from: string, to: string) => {
  const out: string[] = [];
  for (let m = from; m <= to && out.length < 240; m = addYm(m, 1)) out.push(m);
  return out;
};

// ── 늘 같은 값이 나오는 난수 ─────────────────────────────
/** 같은 글자를 넣으면 늘 같은 0~1 값 (새로고침해도 숫자가 바뀌지 않게) */
export const rand = (seed: string) => {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};
/** seed 로 정한 min~max 정수 */
export const rint = (seed: string, min: number, max: number) => Math.floor(min + rand(seed) * (max - min + 1));
/** seed 로 고른 하나 */
export const pick = <T>(seed: string, list: readonly T[]): T => list[Math.floor(rand(seed) * list.length)];
/** 요일 가중치(금 · 토 높음). d: YYYY-MM-DD */
export const dayWeight = (d: string) => [1.25, 0.82, 0.86, 0.9, 0.97, 1.18, 1.35][new Date(`${d}T00:00:00Z`).getUTCDay()];

// ── 그림 ────────────────────────────────────────────────
const IMG_COLORS = ['#e8590c', '#c2410c', '#b45309', '#a16207', '#be123c', '#9f1239', '#7c2d12', '#334155', '#0f766e', '#1d4ed8'];
const escXml = (t: string) => t.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * 데모 그림: 색 · 글자가 들어간 SVG 를 data: 주소로 바로 만든다 (서버 없이 정적 사이트에서도 보이게).
 * 디자이너가 실제 사진으로 바꾸기 쉽게 한곳에서 만든다.
 */
/** 이 탭에서 올린 사진 (packages/web 의 demo-fetch 가 넣는다). 없으면 undefined */
export const upImg = (id: string) => (globalThis as { __demoFiles?: Record<string, string> }).__demoFiles?.[id];
export const img = (seed: string, label = '', w = 800, h = 800) => {
  let n = 0;
  for (const c of seed) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const a = IMG_COLORS[n % IMG_COLORS.length];
  const b = IMG_COLORS[(n >> 3) % IMG_COLORS.length];
  const m = Math.min(w, h);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>` +
    `<rect width="100%" height="100%" fill="url(#g)"/>` +
    `<circle cx="${w * 0.78}" cy="${h * 0.22}" r="${m * 0.18}" fill="#fff" opacity=".12"/>` +
    `<circle cx="${w * 0.15}" cy="${h * 0.85}" r="${m * 0.28}" fill="#fff" opacity=".08"/>` +
    `<text x="50%" y="50%" fill="#fff" font-family="Pretendard, Apple SD Gothic Neo, sans-serif" font-size="${Math.round(m / 12)}" font-weight="700" text-anchor="middle" dominant-baseline="middle">${escXml(label || '안성깍두기')}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

// ── 매장 ────────────────────────────────────────────────
export type StoreType = 'DIRECT' | 'FRANCHISE' | 'PARTNER';
export type StoreStatus = 'PREPARING' | 'OPEN' | 'CHECK' | 'CLOSED';

export interface DemoStore {
  id: string;
  code: string;
  name: string;
  type: StoreType;
  status: StoreStatus;
  closeNote: string | null;
  address: string;
  phone: string;
  hours: string;
  links: { place?: string; insta?: string; blog?: string; threads?: string; kakao?: string };
  profile: { holiday: string; delivery: string; sido: string; sigungu: string };
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  contractStart: string;
  contractEnd: string;
  royaltyType: 'RATE' | 'FIXED' | 'NONE';
  royaltyValue: number;
  posVendor: string;
  posStoreId: string;
  note: string;
  aliases: string[];
  bizNo: string;
  bizName: string;
  bizOwner: string;
  bizType: string;
  bizItem: string;
  bizAddress: string;
  taxEmail: string;
  /** 지도용 좌표 */
  lat: number;
  lng: number;
  /** 하루 평균 매출(원), 데모 매출을 만들 때 쓴다 */
  avgDaily: number;
}

const S = (
  n: number,
  name: string,
  type: StoreType,
  status: StoreStatus,
  sido: string,
  sigungu: string,
  addr: string,
  owner: string,
  lat: number,
  lng: number,
  avgDaily: number,
  openedYm: string,
): DemoStore => {
  const code = `AK${String(n).padStart(3, '0')}`;
  const short = name.replace('안성깍두기 ', '');
  return {
    id: `st-${String(n).padStart(2, '0')}`,
    code,
    name,
    type,
    status,
    closeNote: status === 'CLOSED' ? '임대차 만료로 영업 종료 (보증금 정산 완료)' : null,
    address: `${sido} ${sigungu} ${addr}`,
    phone: `0${rint(code + 'tel', 31, 33)}-${rint(code + 'a', 600, 899)}-${rint(code + 'b', 1000, 9999)}`,
    hours: type === 'PARTNER' ? '09:00 - 18:00' : '11:00 - 22:00 (브레이크 15:00 - 16:30)',
    links: {
      place: `https://m.place.naver.com/restaurant/${1000000 + n * 7919}`,
      insta: `https://www.instagram.com/ak_${short.replace(/점$/, '')}`,
      blog: `https://blog.naver.com/ak_${n}`,
    },
    profile: { holiday: pick(code + 'h', ['매주 월요일', '연중무휴', '매주 화요일', '둘째 · 넷째 월요일']), delivery: pick(code + 'd', ['배민 · 쿠팡이츠', '배민', '포장만', '배민 · 요기요 · 쿠팡이츠']), sido, sigungu },
    ownerName: owner,
    ownerPhone: `010-${rint(code + 'p1', 2000, 9899)}-${rint(code + 'p2', 1000, 9999)}`,
    ownerEmail: `owner${String(n).padStart(2, '0')}@example.com`,
    contractStart: `${openedYm}-01`,
    contractEnd: `${Number(openedYm.slice(0, 4)) + 5}${openedYm.slice(4)}-${lastDay(openedYm)}`,
    royaltyType: type === 'DIRECT' || type === 'PARTNER' ? 'NONE' : n % 3 === 0 ? 'FIXED' : 'RATE',
    royaltyValue: type === 'DIRECT' || type === 'PARTNER' ? 0 : n % 3 === 0 ? 1_100_000 : 3,
    posVendor: type === 'PARTNER' ? '없음' : n % 2 ? 'KIWOOM' : 'OKPOS',
    posStoreId: `${n % 2 ? 'KW' : 'OK'}${700000 + n * 131}`,
    note: pick(code + 'n', ['주말 저녁 대기 많음', '배달 비중 높음', '점주 직접 운영, 주방 인력 2명', '오픈 1년 차 · 재방문 비율 높음', '주차 공간 협소 · 포장 비중 높음']),
    aliases: [short, `${short.replace(/점$/, '')}`],
    bizNo: `${rint(code + 'z1', 100, 899)}-${rint(code + 'z2', 10, 89)}-${rint(code + 'z3', 10000, 99999)}`,
    bizName: type === 'PARTNER' ? name : `${name}`,
    bizOwner: owner,
    bizType: type === 'PARTNER' ? '도매 및 소매업' : '음식점업',
    bizItem: type === 'PARTNER' ? '수산물 가공품' : '한식 일반 음식점',
    bizAddress: `${sido} ${sigungu} ${addr}`,
    taxEmail: `tax${String(n).padStart(2, '0')}@example.com`,
    lat,
    lng,
    avgDaily,
  };
};

export const STORES: DemoStore[] = [
  S(1, '안성깍두기 안성본점', 'DIRECT', 'OPEN', '경기도', '안성시', '중앙로 412 1층', '김도윤', 37.0079, 127.2797, 4_850_000, '2019-03'),
  S(2, '안성깍두기 공도점', 'DIRECT', 'OPEN', '경기도', '안성시', '공도읍 서동대로 4471', '김도윤', 36.9971, 127.1712, 3_920_000, '2020-06'),
  S(3, '안성깍두기 평택고덕점', 'FRANCHISE', 'OPEN', '경기도', '평택시', '고덕여염길 88 상가동 105호', '이서준', 37.0479, 127.0503, 3_610_000, '2021-04'),
  S(4, '안성깍두기 동탄호수점', 'FRANCHISE', 'OPEN', '경기도', '화성시', '동탄호수공원로 21 2층', '박지우', 37.1726, 127.1048, 4_230_000, '2021-09'),
  S(5, '안성깍두기 천안불당점', 'FRANCHISE', 'OPEN', '충청남도', '천안시 서북구', '불당21로 67 1층', '최하은', 36.8142, 127.1063, 3_380_000, '2022-02'),
  S(6, '안성깍두기 수원인계점', 'FRANCHISE', 'OPEN', '경기도', '수원시 팔달구', '효원로 265 1층', '정민재', 37.2636, 127.0286, 3_150_000, '2022-05'),
  S(7, '안성깍두기 용인기흥점', 'FRANCHISE', 'OPEN', '경기도', '용인시 기흥구', '구갈로 54 1층', '강예린', 37.2754, 127.1159, 2_870_000, '2022-08'),
  S(8, '안성깍두기 오산세교점', 'FRANCHISE', 'OPEN', '경기도', '오산시', '세교로 101 1층', '윤시우', 37.1817, 127.0458, 2_640_000, '2023-01'),
  S(9, '안성깍두기 청주율량점', 'FRANCHISE', 'OPEN', '충청북도', '청주시 청원구', '율량로 177 1층', '장수아', 36.6676, 127.4872, 2_980_000, '2023-03'),
  S(10, '안성깍두기 세종나성점', 'FRANCHISE', 'OPEN', '세종특별자치시', '나성동', '나성로 125 1층', '임건우', 36.4845, 127.2584, 3_470_000, '2023-06'),
  S(11, '안성깍두기 분당정자점', 'FRANCHISE', 'OPEN', '경기도', '성남시 분당구', '정자일로 156 1층', '한지민', 37.3669, 127.1085, 3_890_000, '2023-09'),
  S(12, '안성깍두기 대전둔산점', 'FRANCHISE', 'CHECK', '대전광역시', '서구', '대덕대로 233 1층', '오태윤', 36.3518, 127.3786, 2_210_000, '2024-01'),
  S(13, '안성깍두기 아산배방점', 'FRANCHISE', 'OPEN', '충청남도', '아산시', '배방읍 희망로 46 1층', '서유나', 36.7787, 127.0544, 2_760_000, '2024-04'),
  S(14, '안성깍두기 이천중리점', 'FRANCHISE', 'OPEN', '경기도', '이천시', '중리천로 36 1층', '신동현', 37.2794, 127.4425, 2_530_000, '2024-07'),
  S(15, '안성깍두기 광교중앙점', 'FRANCHISE', 'OPEN', '경기도', '수원시 영통구', '광교중앙로 140 1층', '권나은', 37.2886, 127.0511, 3_720_000, '2024-10'),
  S(16, '안성깍두기 판교역점', 'FRANCHISE', 'PREPARING', '경기도', '성남시 분당구', '판교역로 166 B1', '황준서', 37.3947, 127.1112, 0, '2027-01'),
  S(17, '안성깍두기 송도센트럴점', 'FRANCHISE', 'PREPARING', '인천광역시', '연수구', '센트럴로 160 1층', '문서연', 37.3925, 126.6390, 0, '2027-02'),
  S(18, '안성깍두기 안중점', 'FRANCHISE', 'CLOSED', '경기도', '평택시', '안중읍 안현로 302', '배현수', 36.9866, 126.9302, 0, '2021-11'),
  S(19, '바다수산 (쭈꾸미 납품)', 'PARTNER', 'OPEN', '충청남도', '보령시', '대천항중앙길 38', '조광호', 36.3256, 126.5113, 0, '2019-01'),
  S(20, '한결물류 (냉동 배송)', 'PARTNER', 'OPEN', '경기도', '이천시', '마장면 덕이로 154', '유재혁', 37.2462, 127.3714, 0, '2020-01'),
];

/** 인스타 · 스레드 아이디 (영문). 공도점은 본사 계정을 같이 쓴다 */
export const STORE_HANDLE: Record<string, string> = {
  'st-01': 'ak_anseong', 'st-02': 'ggagdugi.official', 'st-03': 'ak_pyeongtaek_godeok', 'st-04': 'ak_dongtan_hosu',
  'st-05': 'ak_cheonan_buldang', 'st-06': 'ak_suwon_ingye', 'st-07': 'ak_yongin_giheung', 'st-08': 'ak_osan_segyo',
  'st-09': 'ak_cheongju_yullyang', 'st-10': 'ak_sejong_naseong', 'st-11': 'ak_bundang_jeongja', 'st-12': 'ak_daejeon_dunsan',
  'st-13': 'ak_asan_baebang', 'st-14': 'ak_icheon_jungri', 'st-15': 'ak_gwanggyo', 'st-16': 'ak_pangyo_station',
  'st-17': 'ak_songdo_central', 'st-18': 'ak_anjung', 'st-19': 'bada_seafood', 'st-20': 'hangyeol_logis',
};
for (const s of STORES) {
  const h = STORE_HANDLE[s.id];
  s.links.insta = `https://www.instagram.com/${h}`;
  s.links.threads = `https://www.threads.com/@${h}`;
  s.links.kakao = `https://pf.kakao.com/_ak${s.id.replace('st-', '')}Xq`;
}

/** 문을 연(매출이 나는) 직영 · 가맹 매장 */
export const OPEN_STORES = STORES.filter((s) => s.type !== 'PARTNER' && (s.status === 'OPEN' || s.status === 'CHECK'));
export const BRAND_STORES = STORES.filter((s) => s.type !== 'PARTNER');
export const storeById = (id: string | null | undefined) => STORES.find((s) => s.id === id) ?? STORES[0];
/** 화면에 짧게 보일 이름 (안성깍두기 떼고) */
export const shortName = (s: { name: string }) => s.name.replace('안성깍두기 ', '');

/** 매장 하루 매출(원). 요일 · 매장 · 날짜로 정해져 새로고침해도 같다 */
export const storeDaySales = (s: DemoStore, d: string) => {
  if (!s.avgDaily || d > ymd()) return 0;
  if (d < s.contractStart) return 0;
  const base = s.avgDaily * dayWeight(d) * (0.85 + rand(s.id + d) * 0.3);
  return Math.round(base / 100) * 100;
};
/** 하루 주문 수 (객단가 약 3만 2천 원) */
export const storeDayOrders = (s: DemoStore, d: string) => Math.round(storeDaySales(s, d) / (29_000 + rand(s.id + d + 'o') * 7_000));

// ── 사람 ────────────────────────────────────────────────
export const HQ_PEOPLE = [
  { id: 'u-hq-01', name: '안지훈', email: 'ceo@example.com', hqRole: 'ADMIN', title: '대표' },
  { id: 'u-hq-02', name: '이수민', email: 'sumin@example.com', hqRole: 'STAFF', title: '운영팀장' },
  { id: 'u-hq-03', name: '박준호', email: 'junho@example.com', hqRole: 'STAFF', title: '슈퍼바이저' },
  { id: 'u-hq-04', name: '김하늘', email: 'haneul@example.com', hqRole: 'STAFF', title: '마케팅 담당' },
  { id: 'u-hq-05', name: '정우진', email: 'woojin@example.com', hqRole: 'STAFF', title: '물류 담당' },
  { id: 'u-hq-06', name: '최유리', email: 'yuri@example.com', hqRole: 'STAFF', title: '회계 담당' },
] as const;
export const ME_HQ = HQ_PEOPLE[0];
/** 점주 포털에서 로그인한 점주 (평택고덕점) */
export const ME_OWNER_STORE = STORES[2];

// ── 메뉴 · 물류 품목 ────────────────────────────────────
export const MENUS = [
  { name: '쭈꾸미삼겹', price: 15_000, share: 0.24 },
  { name: '쭈꾸미우삼겹', price: 16_000, share: 0.19 },
  { name: '쭈꾸미철판', price: 14_000, share: 0.13 },
  { name: '쭈꾸미새우', price: 16_000, share: 0.08 },
  { name: '쭈꾸미왕새우', price: 18_000, share: 0.05 },
  { name: '쭈꾸미정식', price: 12_000, share: 0.07 },
  { name: '깍두기볶음밥', price: 3_000, share: 0.09 },
  { name: '치즈 추가', price: 3_000, share: 0.04 },
  { name: '쭈꾸미낙지만두', price: 7_000, share: 0.03 },
  { name: '계란찜', price: 4_000, share: 0.03 },
  { name: '음료 · 주류', price: 5_000, share: 0.05 },
] as const;

export const PRODUCTS = [
  { id: 'p-01', code: 'JK-01', name: '쭈꾸미 원팩 (양념) 1kg', unit: '팩', price: 21_500, category: '쭈꾸미', required: true },
  { id: 'p-02', code: 'JK-02', name: '쭈꾸미 손질 생물 2kg', unit: '박스', price: 39_000, category: '쭈꾸미', required: true },
  { id: 'p-03', code: 'MT-01', name: '삼겹 슬라이스 2kg', unit: '팩', price: 28_000, category: '육류', required: true },
  { id: 'p-04', code: 'MT-02', name: '우삼겹 슬라이스 2kg', unit: '팩', price: 31_000, category: '육류', required: true },
  { id: 'p-05', code: 'SF-01', name: '새우 (21/25) 1kg', unit: '팩', price: 18_500, category: '해산물', required: false },
  { id: 'p-06', code: 'SC-01', name: '쭈꾸미 양념 소스 5kg', unit: '통', price: 42_000, category: '소스', required: true },
  { id: 'p-07', code: 'KD-01', name: '깍두기 10kg', unit: '박스', price: 26_000, category: '반찬', required: true },
  { id: 'p-08', code: 'KD-02', name: '볶음밥용 깍두기 다짐 3kg', unit: '팩', price: 14_500, category: '반찬', required: false },
  { id: 'p-09', code: 'SD-01', name: '콩나물 4kg', unit: '봉', price: 7_800, category: '채소', required: false },
  { id: 'p-10', code: 'SD-02', name: '모짜렐라 치즈 2.5kg', unit: '봉', price: 23_000, category: '유제품', required: false },
  { id: 'p-11', code: 'DM-01', name: '쭈꾸미낙지만두 1kg', unit: '봉', price: 12_800, category: '사이드', required: false },
  { id: 'p-12', code: 'PK-01', name: '포장 용기 세트 (100개)', unit: '세트', price: 19_000, category: '소모품', required: false },
] as const;
