/**
 * 상권 분석(area) · 경쟁 · 배달(comp) · AI 비서(ai) · 깍두기 상담(consult) · AI 본사(office) 화면의 가짜 API.
 *
 * - 저장 · 수정 · 삭제는 이 파일 안의 메모리 목록을 바꿔서, 새로고침 전까지 화면에 그대로 남는다.
 * - 맥미니에 맡기는 작업(오픈업 조회 · 주변 경쟁점 찾기)은 폴링 GET 이 바로 'DONE' 을 준다.
 * - AI 대화 · 상담에 새로 보낸 말은 잠깐(약 3초) RUNNING 이었다가 DONE 이 된다 (답 쓰는 모양을 볼 수 있게).
 */
import { del, get, patch, post, put, type Ctx, type Route } from '../core';
import {
  BRAND_STORES,
  HQ_PEOPLE,
  ME_HQ,
  OPEN_STORES,
  PRODUCTS,
  STORES,
  addDays,
  ago,
  daysBetween,
  img,
  iso,
  lastDay,
  pick,
  rand,
  rint,
  shortName,
  storeById,
  storeDaySales,
  ym,
  ymd,
  type DemoStore,
} from '../base';

// ════════════════════════════════════════════════════════════
// 공용 도우미
// ════════════════════════════════════════════════════════════
let seq = 0;
const newId = (p: string) => `${p}-${Date.now().toString(36)}${(++seq).toString(36)}`;
const pad = (n: number) => String(n).padStart(2, '0');
/** ms → 'YYYY-MM-DD HH:mm' (한국 시간) */
const kstStamp = (ms: number) => {
  const d = new Date(ms + 9 * 3_600_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
};
const daysQ = (ctx: Ctx, def = 30) => {
  const n = Number(ctx.query.get('days'));
  return Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), 365) : def;
};
const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

// ════════════════════════════════════════════════════════════
// 상권 (areas)
// ════════════════════════════════════════════════════════════
type LL = [number, number];
type AreaStatus = 'CANDIDATE' | 'WATCH' | 'CONFIRMED' | 'TERRITORY';
interface AreaShape {
  type: 'poly' | 'free' | 'rect' | 'circle';
  pts: LL[];
  c?: LL;
  r?: number;
}
interface Area {
  id: string;
  name: string;
  status: AreaStatus;
  shape: AreaShape;
  center: LL | null;
  storeId: string | null;
  hidden: boolean;
  color: string | null;
  tags: string[];
  memo: string | null;
  address: string | null;
  updatedAt: string;
}

const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
const mPerLng = (lat: number) => 111320 * Math.cos((lat * Math.PI) / 180);
function circlePts(lat: number, lng: number, r: number, n = 48): LL[] {
  const out: LL[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 2 * Math.PI;
    out.push([r6(lat + (r * Math.cos(t)) / 110540), r6(lng + (r * Math.sin(t)) / mPerLng(lat))]);
  }
  return out;
}
/** 중심에서 반경 r(m) 쯤의 들쭉날쭉한 다각형 */
function blob(seed: string, lat: number, lng: number, r: number, n: number): LL[] {
  const out: LL[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 2 * Math.PI + rand(seed + i + 't') * 0.3;
    const rr = r * (0.7 + rand(seed + i) * 0.55);
    out.push([r6(lat + (rr * Math.cos(t)) / 110540), r6(lng + (rr * Math.sin(t)) / mPerLng(lat))]);
  }
  return out;
}
function rectAround(lat: number, lng: number, w: number, h: number): LL[] {
  const dy = h / 2 / 110540,
    dx = w / 2 / mPerLng(lat);
  return [
    [r6(lat + dy), r6(lng - dx)],
    [r6(lat + dy), r6(lng + dx)],
    [r6(lat - dy), r6(lng + dx)],
    [r6(lat - dy), r6(lng - dx)],
  ];
}
const centroid = (P: LL[]): LL => [r6(P.reduce((s, p) => s + p[0], 0) / P.length), r6(P.reduce((s, p) => s + p[1], 0) / P.length)];

function mkShape(kind: AreaShape['type'], seed: string, lat: number, lng: number, r: number): AreaShape {
  if (kind === 'circle') return { type: 'circle', pts: circlePts(lat, lng, r), c: [lat, lng], r };
  if (kind === 'rect') return { type: 'rect', pts: rectAround(lat, lng, r * 2.2, r * 1.5) };
  if (kind === 'free') return { type: 'free', pts: blob(seed, lat, lng, r, 16) };
  return { type: 'poly', pts: blob(seed, lat, lng, r, 7) };
}

const AREA_SEED: [string, AreaStatus, AreaShape['type'], number, number, number, string | null, string | null, string[], string, string, boolean][] = [
  // 이름, 상태, 모양, 위도, 경도, 반경(m), 매장, 색, 태그, 메모, 주소, 숨김
  ['안성 중앙로 본점 상권', 'TERRITORY', 'poly', 37.0079, 127.2797, 650, 'st-01', null, ['본점', '구도심', '주차 협소'], '본점 반경 650m 영업지역. 안성시장 · 중앙로 유동인구 중심, 저녁 직장인 회식 수요가 많음.', '경기도 안성시 중앙로 412', false],
  ['평택 고덕 신도시 상권', 'TERRITORY', 'free', 37.0479, 127.0503, 900, 'st-03', '#5aa9ff', ['신도시', '삼성 협력사', '가족 외식'], '고덕국제신도시 상업지구 전체. 삼성 평택캠퍼스 출퇴근 동선, 주말 가족 단위 많음.', '경기도 평택시 고덕여염길 88', false],
  ['동탄 호수공원 상권', 'TERRITORY', 'circle', 37.1726, 127.1048, 800, 'st-04', null, ['신도시', '호수공원', '젊은 가족'], '반경 800m 원형 영업지역. 호수공원 산책 동선, 주말 저녁 대기 발생.', '경기도 화성시 동탄호수공원로 21', false],
  ['분당 정자역 카페거리', 'TERRITORY', 'rect', 37.3669, 127.1085, 500, 'st-11', '#14b8a6', ['오피스', '카페거리', '회식'], '정자역 ~ 정자일로 사각 구역. 평일 점심 · 저녁 회식 비중 높음.', '경기도 성남시 분당구 정자일로 156', false],
  ['광교 중앙역 상권', 'TERRITORY', 'poly', 37.2886, 127.0511, 700, 'st-15', null, ['신도시', '오피스텔', '배달 많음'], '광교중앙역 ~ 경기도청 신청사 일대. 배달 비중 35% 이상.', '경기도 수원시 영통구 광교중앙로 140', false],
  ['판교역 테크노밸리', 'CONFIRMED', 'rect', 37.3947, 127.1112, 600, null, null, ['오피스', 'IT 기업', '평일 점심'], '2027년 1월 판교역점 오픈 확정. 임대차 계약 완료, 인테리어 착공 12월 말.', '경기도 성남시 분당구 판교역로 166', false],
  ['송도 센트럴파크', 'CONFIRMED', 'circle', 37.3925, 126.639, 900, null, '#3ecf8e', ['신도시', '관광', '주말 강세'], '송도센트럴점 2027년 2월 오픈 예정. 센트럴파크 · 트리플스트리트 동선.', '인천광역시 연수구 센트럴로 160', false],
  ['천안 신부동 터미널', 'CANDIDATE', 'poly', 36.8197, 127.1563, 550, null, null, ['대학가', '터미널', '경쟁점 많음'], '단국대 · 상명대 학생 수요. 반경 500m 안 쭈꾸미 경쟁점 3곳, 임대료 평당 12만 원 수준.', '충청남도 천안시 동남구 신부동 454', false],
  ['평택 소사벌 택지', 'CANDIDATE', 'free', 36.9998, 127.1068, 700, null, '#ff9a3c', ['택지지구', '가족 외식'], '소사벌 상업지구 1층 매물 2곳 검토 중. 고덕점과 4km 떨어져 영업지역 겹침 없음.', '경기도 평택시 비전동 소사벌 상업지구', false],
  ['오산 운암뜰', 'CANDIDATE', 'circle', 37.1559, 127.0699, 500, null, null, ['구도심', '저렴한 임대료'], '오산세교점과 3km. 점주 문의 2건 들어와 있음, 상권 조사 필요.', '경기도 오산시 운암로 일대', true],
  ['화성 봉담 2지구', 'CANDIDATE', 'poly', 37.2176, 126.9512, 600, null, '#e5432f', ['신도시', '입주 진행 중'], '2027년 상반기 입주 마무리. 상가 공실률 높아 임대 조건 협상 여지 있음.', '경기도 화성시 봉담읍 동화리', false],
  ['청주 지웰시티', 'WATCH', 'rect', 36.6406, 127.4312, 650, null, null, ['복합몰', '오피스텔', '젊은 층'], '청주율량점과 5km. 지웰시티 상권 매출 추이 지켜보는 중.', '충청북도 청주시 흥덕구 대농로 17', false],
  ['세종 보람동 시청', 'WATCH', 'free', 36.4801, 127.2891, 600, null, '#a855f7', ['관공서', '평일 점심'], '세종시청 · 교육청 주변. 주말 공동화 심해 평일 매출만 기대 가능.', '세종특별자치시 보람동 한누리대로 2130', false],
  ['용인 수지구청역', 'WATCH', 'circle', 37.3223, 127.0951, 700, null, null, ['역세권', '학원가'], '학원가 저녁 수요 · 가족 외식. 경쟁 브랜드 진돗가비 1곳 영업 중.', '경기도 용인시 수지구 풍덕천로 일대', true],
  ['이천 증포동 (예전 후보)', 'WATCH', 'poly', 37.2864, 127.4567, 450, null, '#64748b', ['보류'], '이천중리점과 2km로 가까워 보류. 2027년 재검토.', '경기도 이천시 증포동', false],
];

const AREAS: Area[] = AREA_SEED.map(([name, status, kind, lat, lng, r, storeId, color, tags, memo, address, hidden], i) => {
  const shape = mkShape(kind, `area${i}`, lat, lng, r);
  return {
    id: `area-${pad(i + 1)}`,
    name,
    status,
    shape,
    center: shape.c ?? centroid(shape.pts),
    storeId,
    hidden,
    color,
    tags,
    memo,
    address,
    updatedAt: iso(-(i * 3 + 1), 9 + (i % 8), (i * 13) % 60),
  };
});

const areaFromBody = (b: Record<string, unknown>, base?: Area): Area => {
  const shape = (b.shape as AreaShape | undefined) ?? base?.shape ?? { type: 'poly', pts: [] };
  const a: Area = {
    id: base?.id ?? newId('area'),
    name: String(b.name ?? base?.name ?? '새 상권'),
    status: (b.status as AreaStatus | undefined) ?? base?.status ?? 'CANDIDATE',
    shape,
    center: shape.c ?? (shape.pts.length ? centroid(shape.pts) : null),
    storeId: b.storeId !== undefined ? ((b.storeId as string | null) ?? null) : (base?.storeId ?? null),
    hidden: b.hidden !== undefined ? !!b.hidden : (base?.hidden ?? false),
    color: b.color !== undefined ? ((b.color as string | null) ?? null) : (base?.color ?? null),
    tags: Array.isArray(b.tags) ? (b.tags as string[]) : (base?.tags ?? []),
    memo: b.memo !== undefined ? String(b.memo ?? '') : (base?.memo ?? ''),
    address: base?.address ?? (shape.pts.length ? '지도에서 그린 상권' : null),
    updatedAt: new Date().toISOString(),
  };
  return a;
};

// ════════════════════════════════════════════════════════════
// 지도 검색 · 오픈업 (geo)
// ════════════════════════════════════════════════════════════
interface GeoHit {
  name: string;
  address: string;
  lat: number;
  lng: number;
  kind: 'address' | 'place';
}
interface ObBuilding {
  k: string;
  addr: string;
  nm: string;
  d: number;
  sales: number | null;
  count: number;
}
interface ObResult {
  q: string;
  place: string;
  isPlace: boolean;
  isAddr: boolean;
  rough: boolean;
  alts: string[];
  lat: number;
  lng: number;
  main: ObBuilding;
  monthSales: number | null;
  hidden: boolean;
  stores: { nm: string; sl: string; mi: string }[];
  cats: [string, number][];
  hit: { nm: string; sl: string }[];
  pattern: { weekday: number[]; weekdayPct: number; weekendPct: number; femalePct: number; malePct: number } | null;
  near: ObBuilding[];
  at: string;
}
interface ObHist {
  id: string;
  q: string;
  place: string;
  by: string | null;
  at: string;
  status: string;
  ok: boolean;
  monthSales: number | null;
  error: string | null;
}

const PLACES: { name: string; address: string; lat: number; lng: number }[] = [
  { name: '평택역', address: '경기도 평택시 평택로 51', lat: 36.9908, lng: 127.0857 },
  { name: '천안아산역', address: '충청남도 아산시 배방읍 희망로 100', lat: 36.7945, lng: 127.1045 },
  { name: '동탄역', address: '경기도 화성시 동탄역로 151', lat: 37.2002, lng: 127.0957 },
  { name: '수원역', address: '경기도 수원시 팔달구 덕영대로 924', lat: 37.2659, lng: 127.0001 },
  { name: '판교역', address: '경기도 성남시 분당구 판교역로 160', lat: 37.3948, lng: 127.1111 },
  { name: '청주 지웰시티몰', address: '충청북도 청주시 흥덕구 대농로 17', lat: 36.6406, lng: 127.4312 },
  { name: '세종시청', address: '세종특별자치시 보람동 한누리대로 2130', lat: 36.4801, lng: 127.2891 },
  { name: '송도 트리플스트리트', address: '인천광역시 연수구 송도과학로16번길 33-4', lat: 37.3796, lng: 126.6618 },
];

function geoSearch(q: string): GeoHit[] {
  const t = q.replace(/\s+/g, '');
  const stores = STORES.filter((s) => s.type !== 'PARTNER' && (s.name.replace(/\s+/g, '').includes(t) || s.address.replace(/\s+/g, '').includes(t)));
  const places = PLACES.filter((p) => p.name.replace(/\s+/g, '').includes(t) || p.address.replace(/\s+/g, '').includes(t));
  const out: GeoHit[] = [
    ...stores.map((s) => ({ name: s.name, address: s.address, lat: s.lat, lng: s.lng, kind: 'place' as const })),
    ...places.map((p) => ({ ...p, kind: 'place' as const })),
  ];
  if (out.length) return out.slice(0, 6);
  // 모르는 말이면 말 속 도시 이름(평택 · 수원 …)에 맞는 매장 근처, 없으면 안성 근처 후보 3곳
  const city = STORES.find((s) => q.split(/\s+/).some((w) => w.length >= 2 && s.address.split(' ').some((a) => a.length >= 2 && (a.startsWith(w.slice(0, 2)) || w.startsWith(a.replace(/[시군구]$/, ''))))));
  const base = city ? { lat: city.lat, lng: city.lng, region: city.address.split(' ').slice(0, 2).join(' ') } : { lat: STORES[0].lat, lng: STORES[0].lng, region: '경기도 안성시' };
  const word = q.split(/\s+/).filter(Boolean).slice(-1)[0] ?? q;
  const n = rint(q + 'no', 12, 380);
  return [
    { name: q, address: `${base.region} 중앙로 ${n} 1층`, lat: r6(base.lat + 0.002), lng: r6(base.lng + 0.001), kind: 'place' },
    { name: `${word} 공영주차장`, address: `${base.region} 중앙로${n % 9 + 1}번길 22`, lat: r6(base.lat - 0.001), lng: r6(base.lng + 0.003), kind: 'place' },
    { name: '', address: `${base.region} 시청로 ${n + 40}`, lat: r6(base.lat + 0.004), lng: r6(base.lng - 0.002), kind: 'address' },
  ];
}

const SHOP_NAMES = [
  ['스타벅스', '카페'],
  ['메가커피', '카페'],
  ['교촌치킨', '치킨'],
  ['본죽&비빔밥', '한식'],
  ['김밥천국', '분식'],
  ['홍콩반점0410', '중식'],
  ['명륜진사갈비', '고기'],
  ['역전할머니맥주', '주점'],
  ['파리바게뜨', '베이커리'],
  ['서브웨이', '패스트푸드'],
  ['올리브영', '소매'],
  ['GS25', '편의점'],
  ['진돗가비불쭈꾸미', '한식'],
  ['봉구스밥버거', '분식'],
  ['이디야커피', '카페'],
  ['맘스터치', '패스트푸드'],
] as const;

function obResult(q: string, at: string, variant: 'full' | 'rough' | 'hidden' = 'full'): ObResult {
  const hitStore = STORES.find((s) => s.type !== 'PARTNER' && q.replace(/\s+/g, '').includes(shortName(s).replace(/점$/, '').replace(/\s+/g, '')));
  const geo = hitStore ? { name: hitStore.name, address: hitStore.address, lat: hitStore.lat, lng: hitStore.lng } : (geoSearch(q)[0] ?? PLACES[0]);
  const n = rint(q + 'cnt', 9, 16);
  const shops = Array.from({ length: n }, (_, i) => {
    const [nm, cat] = SHOP_NAMES[(rint(q + 's', 0, 15) + i * 5) % SHOP_NAMES.length];
    return { nm: `${nm} ${geo.address.split(' ')[1]?.replace(/[시군구]$/, '') ?? ''}점`.trim(), sl: cat, mi: `${rint(q + 'mi' + i, 1, 4)}층` };
  });
  if (hitStore) shops.unshift({ nm: hitStore.name, sl: '한식', mi: '1층' });
  const cats = new Map<string, number>();
  shops.forEach((s) => cats.set(s.sl, (cats.get(s.sl) ?? 0) + 1));
  const month = rint(q + 'ms', 18_000, 92_000);
  const wk = [0.12, 0.11, 0.12, 0.13, 0.17, 0.2, 0.15].map((v, i) => round(v + (rand(q + 'w' + i) - 0.5) * 0.03, 3));
  const wd = Math.round((wk.slice(0, 5).reduce((a, b) => a + b, 0) / wk.reduce((a, b) => a + b, 0)) * 100);
  const fem = rint(q + 'f', 41, 58);
  const road = geo.address.split(' ').slice(0, 4).join(' ');
  return {
    q,
    place: variant === 'rough' ? geo.address.split(' ').slice(0, 3).join(' ') : geo.address,
    isPlace: !!hitStore || !/\d/.test(q),
    isAddr: !hitStore && /\d/.test(q),
    rough: variant === 'rough',
    alts: [`${road} 옆 건물`, `${geo.address.split(' ').slice(0, 2).join(' ')} 중심상가`],
    lat: geo.lat,
    lng: geo.lng,
    main: { k: `b-${rint(q, 1000, 9999)}`, addr: geo.address, nm: hitStore ? `${shortName(hitStore).replace(/점$/, '')} 프라자` : `${geo.name || '중앙'} 빌딩`, d: 0, sales: variant === 'hidden' ? null : month, count: shops.length },
    monthSales: variant === 'hidden' ? null : month,
    hidden: variant === 'hidden',
    stores: shops,
    cats: [...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
    hit: variant === 'rough' ? [] : hitStore ? [{ nm: hitStore.name, sl: '한식' }] : [{ nm: shops[0].nm, sl: shops[0].sl }],
    pattern: { weekday: wk, weekdayPct: wd, weekendPct: 100 - wd, femalePct: fem, malePct: 100 - fem },
    near: Array.from({ length: 5 }, (_, i) => ({
      k: `nb-${rint(q + 'nb' + i, 1000, 9999)}`,
      addr: `${road.replace(/\d+.*$/, '')}${rint(q + 'na' + i, 10, 300)}`,
      nm: pick(q + 'nn' + i, ['', '센트럴타워', '스퀘어 상가', '메디컬빌딩', '프라자', '타운하우스 상가']),
      d: 30 + i * 28 + rint(q + 'nd' + i, 0, 20),
      sales: i === 3 ? null : rint(q + 'nbs' + i, 6_000, 64_000),
      count: rint(q + 'nbc' + i, 3, 14),
    })),
    at,
  };
}

const OB_JOBS = new Map<string, { q: string; at: string; variant: 'full' | 'rough' | 'hidden'; status: string; error: string | null }>();
const OB_HIST: ObHist[] = [
  ['안성깍두기 동탄호수점', 'full', 'DONE', 0.3],
  ['진돗가비불쭈꾸미 평택점', 'full', 'DONE', 26],
  ['판교역로 166', 'full', 'DONE', 50],
  ['천안 신부동 454', 'rough', 'DONE', 74],
  ['쭈꾸미도사 수원인계점', 'hidden', 'DONE', 120],
  ['광교중앙로 140', 'full', 'DONE', 170],
  ['송도 트리플스트리트', 'full', 'DONE', 260],
  ['만복한쭈꾸미 오산점', 'full', 'FAILED', 330],
  ['청주 지웰시티', 'full', 'DONE', 410],
  ['세종시청 앞 상가', 'full', 'CANCELED', 520],
  ['안성깍두기 분당정자점', 'full', 'DONE', 700],
  ['용인 수지구청역 2번 출구', 'full', 'DONE', 980],
].map(([q, variant, status, hAgo], i) => {
  const id = `obj-${pad(i + 1)}`;
  const at = ago((hAgo as number) * 60);
  const error = status === 'FAILED' ? '오픈업 로그인이 풀려 있었어요. 맥미니에서 다시 로그인해 주세요' : status === 'CANCELED' ? '3분 안에 끝나지 않아 취소했어요' : null;
  OB_JOBS.set(id, { q: q as string, at, variant: variant as 'full', status: status as string, error });
  const r = obResult(q as string, at, variant as 'full');
  return {
    id,
    q: q as string,
    place: r.place,
    by: HQ_PEOPLE[i % 4].name,
    at,
    status: status as string,
    ok: status === 'DONE',
    monthSales: status === 'DONE' ? r.monthSales : null,
    error,
  };
});

// ════════════════════════════════════════════════════════════
// 경쟁 · 배달 (comp)
// ════════════════════════════════════════════════════════════
interface NearPlace {
  id: string;
  name: string;
  category: string;
  distance: number;
  address: string;
  phone: string;
  url: string;
  direct: boolean;
  building?: string;
  buildingSales?: number | null;
  buildingStores?: number;
}
interface Scan {
  storeId: string;
  radius: number;
  at: string;
  places: NearPlace[];
}
interface DlvRating {
  baemin: number | null;
  coupang: number | null;
  at: string;
}
interface DlvRow {
  storeId: string;
  days: number;
  total: number;
  delivery: number;
  takeout: number;
  share: number | null;
  prevShare: number | null;
  rating: DlvRating | null;
}

const RIVALS: [string, string, boolean][] = [
  ['진돗가비불쭈꾸미', '한식 > 쭈꾸미요리', true],
  ['만복한쭈꾸미낙지볶음', '한식 > 쭈꾸미요리', true],
  ['쭈꾸미도사', '한식 > 쭈꾸미요리', true],
  ['사월에보리밥과쭈꾸미', '한식 > 보리밥', true],
  ['홍스쭈꾸미', '한식 > 쭈꾸미요리', true],
  ['강금옥쭈꾸미', '한식 > 쭈꾸미요리', true],
  ['뚜선장 쭈꾸미호', '한식 > 쭈꾸미요리', true],
  ['쭈삼이네', '한식 > 쭈꾸미요리', true],
  ['산낙지 한마당', '한식 > 낙지요리', false],
  ['무교동 낙지볶음', '한식 > 낙지요리', false],
  ['오징어 바다', '한식 > 오징어요리', false],
  ['문어 대가', '한식 > 해물, 생선', false],
  ['조방낙지', '한식 > 낙지요리', false],
  ['해물 오징어 불고기', '한식 > 오징어요리', false],
];

function scanFor(s: DemoStore, at: string): Scan {
  const n = rint(s.id + 'nc', 5, 11);
  const dong = s.address.split(' ').slice(2, 3).join('');
  const places: NearPlace[] = Array.from({ length: n }, (_, i) => {
    const [brand, category, direct] = RIVALS[(rint(s.id + 'rv', 0, RIVALS.length - 1) + i * 3) % RIVALS.length];
    const distance = 60 + Math.round(((i + 1) / n) * 700) + rint(s.id + 'd' + i, 0, 30);
    const bSales = i % 5 === 4 ? null : rint(s.id + 'bs' + i, 8_000, 78_000);
    return {
      id: `np-${s.id}-${i}`,
      name: `${brand} ${shortName(s).replace(/점$/, '')}${['점', '2호점', '중앙점', '역점', '직영점'][i % 5]}`,
      category,
      distance: Math.min(distance, 800),
      address: `${s.address.split(' ').slice(0, 3).join(' ')} ${rint(s.id + 'ad' + i, 10, 420)}`,
      phone: `0${rint(s.id + 'tel', 31, 33)}-${rint(s.id + 'p' + i, 600, 899)}-${rint(s.id + 'q' + i, 1000, 9999)}`,
      url: `https://m.place.naver.com/restaurant/${3_000_000 + rint(s.id + 'u' + i, 0, 999_999)}`,
      direct,
      building: `${dong || '중앙'} ${pick(s.id + 'bn' + i, ['프라자', '타워', '스퀘어', '빌딩', '상가', '센트럴'])}`,
      buildingSales: bSales,
      buildingStores: rint(s.id + 'bc' + i, 3, 18),
    };
  });
  return { storeId: s.id, radius: 800, at, places: places.sort((a, b) => a.distance - b.distance) };
}

const NEAR_TARGETS = STORES.filter((s) => s.status !== 'CLOSED' && s.type !== 'PARTNER');
/** 송도센트럴점(준비 중)은 아직 찾지 않은 상태로 둔다 */
const SCANS = new Map<string, Scan>(NEAR_TARGETS.filter((s) => s.id !== 'st-17').map((s, i) => [s.id, scanFor(s, ago(60 * (3 + i * 7)))]));

const DLV_RATING = new Map<string, DlvRating | null>(
  OPEN_STORES.map((s, i) => [
    s.id,
    i === 5
      ? null
      : {
          baemin: i === 9 ? null : round(4.5 + rand(s.id + 'bm') * 0.5, 1),
          coupang: i === 2 ? null : round(4.4 + rand(s.id + 'cp') * 0.6, 1),
          at: ymd(-rint(s.id + 'rat', 1, 20)),
        },
  ]),
);

function dlvRows() {
  const to = ymd(-1);
  const from = addDays(to, -29);
  const pFrom = addDays(from, -30);
  const pTo = addDays(from, -1);
  const rows: DlvRow[] = OPEN_STORES.map((s) => {
    const sum = (a: string, b: string) => daysBetween(a, b).reduce((t, d) => t + storeDaySales(s, d), 0);
    const total = sum(from, to);
    const prev = sum(pFrom, pTo);
    const share = round(16 + rand(s.id + 'dsh') * 22, 1);
    const prevShare = round(share + (rand(s.id + 'dps') - 0.5) * 6, 1);
    return {
      storeId: s.id,
      days: 30,
      total,
      delivery: Math.round((total * share) / 100 / 100) * 100,
      takeout: Math.round((total * (0.07 + rand(s.id + 'tk') * 0.08)) / 100) * 100,
      share,
      prevShare: prev ? prevShare : null,
      rating: DLV_RATING.get(s.id) ?? null,
    };
  });
  return { from, to, rows };
}

// ════════════════════════════════════════════════════════════
// AI 비서 대화 (ai/chat)
// ════════════════════════════════════════════════════════════
type ChatStatus = 'RUNNING' | 'REVIEW' | 'DONE' | 'FAILED';
type ChatAction =
  | { kind: 'order'; title: string; storeId: string; storeName: string; items: { productId: string; name: string; qty: number }[]; memo?: string }
  | { kind: 'calendar'; title: string; start: string; end?: string; allDay?: boolean; location?: string };
interface ChatSource {
  title: string;
  url: string;
}
interface ChatItem {
  id: string;
  text: string;
  status: ChatStatus;
  answer: string | null;
  action: ChatAction | null;
  link: string | null;
  sources: ChatSource[];
  createdAt: string;
  doneAt: string | null;
}

const won = (v: number) => `${v.toLocaleString('ko-KR')}원`;
const man = (v: number) => (v >= 100_000_000 ? `${(v / 100_000_000).toFixed(1)}억` : `${Math.round(v / 10_000).toLocaleString('ko-KR')}만`) + ' 원';

const daySum = (d: string) => OPEN_STORES.reduce((t, s) => t + storeDaySales(s, d), 0);
function salesAnswer(): string {
  const y = ymd(-1);
  const tot = daySum(y);
  const lw = daySum(addDays(y, -7));
  const diff = Math.round(((tot - lw) / Math.max(lw, 1)) * 1000) / 10;
  const top = [...OPEN_STORES].sort((a, b) => storeDaySales(b, y) - storeDaySales(a, y));
  const mStart = `${ym()}-01`;
  const month = daysBetween(mStart, y).reduce((t, d) => t + daySum(d), 0);
  return [
    `어제(${y.slice(5).replace('-', '/')}) 전체 매출은 **${man(tot)}**이에요. 지난주 같은 요일보다 ${diff >= 0 ? `${diff}% 늘었어요` : `${-diff}% 줄었어요`}.`,
    '',
    '매출 상위 매장:',
    ...top.slice(0, 3).map((s, i) => `${i + 1}. ${shortName(s)} ${man(storeDaySales(s, y))}`),
    '',
    '매출 하위 매장:',
    ...top.slice(-2).map((s) => `- ${shortName(s)} ${man(storeDaySales(s, y))}`),
    '',
    `이번 달 누적은 ${man(month)}로, 이대로면 월말 약 ${man(Math.round((month / Math.max(1, daysBetween(mStart, y).length)) * lastDay(ym())))} 예상돼요.`,
    '대전둔산점은 점검 중이라 이번 주 매출이 평소의 60% 수준이에요. 슈퍼바이저 방문 일정을 잡아 두는 게 좋겠어요.',
  ].join('\n');
}

const SEED_CHAT: [string, ChatStatus, string, ChatAction | null, string | null, ChatSource[], number, number, number][] = [
  // 질문, 상태, 대답, 승인 대기 일, 링크, 출처, 며칠 전, 시, 분
  [
    '오늘 브리핑 해줘',
    'DONE',
    [
      '좋은 아침이에요, 대표님. 오늘 브리핑이에요.',
      '',
      '매출:',
      '- 어제 전체 매출 5,630만 원 (지난주 같은 요일 대비 +4.2%)',
      '- 1위 안성본점 512만 원, 2위 동탄호수점 447만 원',
      '',
      '발주:',
      '- 오늘 마감 14시까지 발주 안 한 매장 3곳 (수원인계점 · 오산세교점 · 아산배방점)',
      '',
      '리뷰:',
      '- 어제 새 리뷰 27개 · 평균 4.7점, 답글 기다리는 리뷰 6개',
      '- 별점 2점 리뷰 1개 (천안불당점, "쭈꾸미가 질겨요")',
      '',
      '일정:',
      '- 15:00 판교역점 인테리어 현장 점검',
      '- 17:30 신메뉴 쭈꾸미왕새우 시식회',
    ].join('\n'),
    null,
    '/',
    [],
    -4,
    8,
    12,
  ],
  [
    '천안불당점 별점 2점 리뷰 답글 초안 써줘',
    'DONE',
    '이렇게 써 봤어요. 리뷰 화면에서 바로 고쳐 올릴 수 있어요.\n\n"소중한 의견 감사합니다, 고객님. 쭈꾸미가 질기게 느껴지셨다니 정말 죄송해요. 말씀 주신 날 조리 시간을 다시 확인하고 직원 교육을 마쳤어요. 다음 방문 때 꼭 더 맛있는 쭈꾸미로 보답하겠습니다. - 안성깍두기 천안불당점 드림"',
    null,
    '/mkt/reply',
    [],
    -4,
    8,
    20,
  ],
  [
    '요즘 프랜차이즈 뉴스 있어?',
    'DONE',
    [
      '이번 주 프랜차이즈 업계 소식 3가지예요.',
      '',
      '1. 공정위, 가맹사업법 시행령 개정안 입법예고 — 필수품목 거래 조건을 계약서에 꼭 적도록 바뀌어요.',
      '2. 쭈꾸미 산지 가격이 11월보다 8% 올랐어요. 서해안 어획량 감소 영향이에요.',
      '3. 배달앱 중개 수수료 상생안 시행 — 매출 하위 매장은 수수료가 2%p 낮아져요.',
      '',
      '우리 브랜드 영향:',
      '- 필수품목 조항은 가맹계약서 개정 때 반영이 필요해요.',
      '- 쭈꾸미 원가 상승분은 12월 공급가 조정 회의 안건으로 올려 두는 걸 권해요.',
    ].join('\n'),
    null,
    null,
    [
      { title: '공정위, 가맹사업법 시행령 개정안 입법예고', url: 'https://news.example.com/franchise/2026-1201' },
      { title: '서해안 쭈꾸미 어획량 감소… 산지가 8% 상승', url: 'https://news.example.com/market/2026-1203' },
      { title: '배달앱 상생안 시행, 소상공인 수수료 인하', url: 'https://news.example.com/delivery/2026-1205' },
    ],
    -3,
    10,
    5,
  ],
  [
    '평택고덕점 쭈꾸미 원팩 20개, 양념 소스 3통 발주 넣어줘',
    'REVIEW',
    '평택고덕점 발주를 이렇게 넣을게요. 확인하고 실행을 눌러 주세요.',
    {
      kind: 'order',
      title: '평택고덕점 발주',
      storeId: 'st-03',
      storeName: '안성깍두기 평택고덕점',
      items: [
        { productId: PRODUCTS[0].id, name: PRODUCTS[0].name, qty: 20 },
        { productId: PRODUCTS[5].id, name: PRODUCTS[5].name, qty: 3 },
      ],
      memo: '금요일 오전 배송 요청',
    },
    null,
    [],
    -2,
    11,
    40,
  ],
  [
    '이번 달 매출 어때?',
    'DONE',
    '', // 아래에서 매출 대답으로 채운다
    null,
    '/sales?tab=daily',
    [],
    -2,
    14,
    2,
  ],
  [
    '다음 주 화요일 오후 3시에 판교역점 인테리어 점검 일정 잡아줘',
    'REVIEW',
    '캘린더에 이렇게 넣을게요. 맞으면 실행을 눌러 주세요.',
    { kind: 'calendar', title: '판교역점 인테리어 현장 점검', start: `${addDays(ymd(), 5)}T15:00`, end: `${addDays(ymd(), 5)}T16:30`, location: '경기도 성남시 분당구 판교역로 166 B1' },
    null,
    [],
    -1,
    9,
    30,
  ],
  [
    '대전둔산점 매출 왜 떨어졌어?',
    'DONE',
    [
      '대전둔산점은 최근 2주 매출이 그 전 2주보다 31% 줄었어요. 이유로 보이는 것:',
      '',
      '- 11월 말부터 주방 환기 설비 점검으로 저녁 영업을 2시간 줄였어요 (매장 상태: 점검 중)',
      '- 같은 건물 1층에 경쟁 브랜드 쭈꾸미도사가 11/20 오픈했어요',
      '- 배달 비중이 34% → 22%로 떨어졌어요. 배민 평점도 4.8 → 4.5',
      '',
      '권하는 일:',
      '1. 설비 점검 끝나는 날짜를 점주와 확인',
      '2. 배달앱 리뷰 답글 · 쿠폰 재정비',
      '3. 다음 주 슈퍼바이저 방문 일정 잡기',
    ].join('\n'),
    null,
    '/stores/st-12',
    [],
    -1,
    13,
    18,
  ],
  [
    '어제 리뷰 몇 개 달렸어?',
    'DONE',
    '어제 리뷰는 모두 27개예요.\n\n- 네이버 플레이스 19개 · 평균 4.8점\n- 배민 6개 · 평균 4.6점\n- 쿠팡이츠 2개 · 평균 5.0점\n\n답글을 기다리는 리뷰가 6개 있어요. 리뷰 화면에서 AI 답글 초안을 한 번에 만들 수 있어요.',
    null,
    '/mkt/reply',
    [],
    -1,
    18,
    44,
  ],
  [
    '작년 이맘때 경쟁사 정보공개서 비교표 만들어줘',
    'FAILED',
    '정보공개서 원문을 가져오는 중에 공정위 사이트가 응답하지 않았어요. 잠시 뒤 다시 보내 주세요.',
    null,
    null,
    [],
    -1,
    19,
    10,
  ],
  [
    '오늘 발주 안 한 매장 어디야?',
    'DONE',
    '오늘 14시 마감 기준으로 아직 발주하지 않은 매장은 3곳이에요.\n\n- 수원인계점 (어제도 미발주)\n- 오산세교점\n- 아산배방점\n\n점주님께 알림톡으로 발주 안내를 보낼까요? "발주 안내 보내줘"라고 말씀해 주세요.',
    null,
    '/logi',
    [],
    0,
    9,
    5,
  ],
  [
    '오늘 날씨 어때?',
    'DONE',
    '안성은 오늘 맑고 최저 -6도, 최고 3도예요. 저녁에 기온이 많이 떨어져서 따뜻한 쭈꾸미철판 · 계란찜 주문이 늘 것 같아요. 미세먼지는 보통이에요.',
    null,
    null,
    [{ title: '기상청 동네예보 · 안성시', url: 'https://www.weather.go.kr/' }],
    0,
    9,
    12,
  ],
  [
    '광교중앙점 이번 주 쭈꾸미 원팩 10개 추가 발주',
    'REVIEW',
    '광교중앙점에 추가 발주를 넣을게요. 이번 주 판매량이 평소보다 18% 많아서 적당해 보여요.',
    {
      kind: 'order',
      title: '광교중앙점 추가 발주',
      storeId: 'st-15',
      storeName: '안성깍두기 광교중앙점',
      items: [
        { productId: PRODUCTS[0].id, name: PRODUCTS[0].name, qty: 10 },
        { productId: PRODUCTS[6].id, name: PRODUCTS[6].name, qty: 2 },
      ],
    },
    null,
    [],
    0,
    10,
    25,
  ],
];

const CHAT: ChatItem[] = SEED_CHAT.map(([text, status, answer, action, link, sources, d, hh, mm], i) => ({
  id: `chat-${pad(i + 1)}`,
  text,
  status,
  answer: answer || salesAnswer(),
  action,
  link,
  sources,
  createdAt: iso(d, hh, mm),
  doneAt: status === 'REVIEW' ? null : iso(d, hh, mm + 1),
}));

/** 새로 보낸 말: 잠깐 RUNNING 이었다가 이 값으로 바뀐다 */
const CHAT_FINAL = new Map<string, { at: number; done: Omit<ChatItem, 'id' | 'text' | 'createdAt'> }>();
const THINK_MS = 2800;

function answerFor(t: string): Omit<ChatItem, 'id' | 'text' | 'createdAt'> {
  const now = new Date().toISOString();
  const base = { action: null, link: null, sources: [] as ChatSource[], doneAt: now };
  const store = BRAND_STORES.find((s) => t.replace(/\s+/g, '').includes(shortName(s).replace(/점$/, ''))) ?? null;
  if (/발주|주문\s*넣/.test(t)) {
    const s = store ?? storeById('st-03');
    return {
      ...base,
      status: 'REVIEW',
      doneAt: null,
      answer: `${shortName(s)} 발주를 이렇게 넣을게요. 확인하고 실행을 눌러 주세요.`,
      action: {
        kind: 'order',
        title: `${shortName(s)} 발주`,
        storeId: s.id,
        storeName: s.name,
        items: [
          { productId: PRODUCTS[0].id, name: PRODUCTS[0].name, qty: 15 },
          { productId: PRODUCTS[2].id, name: PRODUCTS[2].name, qty: 6 },
          { productId: PRODUCTS[6].id, name: PRODUCTS[6].name, qty: 2 },
        ],
        memo: '다음 배송일 오전 도착',
      },
    };
  }
  if (/일정|미팅|회의|약속|캘린더/.test(t))
    return {
      ...base,
      status: 'REVIEW',
      doneAt: null,
      answer: '캘린더에 이렇게 넣을게요. 맞으면 실행을 눌러 주세요.',
      action: { kind: 'calendar', title: t.replace(/(일정|잡아줘|넣어줘|추가해줘)/g, '').trim().slice(0, 30) || '새 일정', start: `${addDays(ymd(), 1)}T14:00`, end: `${addDays(ymd(), 1)}T15:00`, location: '안성 본사 2층 회의실' },
    };
  if (/매출|얼마|팔/.test(t)) {
    if (store) {
      const y = ymd(-1);
      const L = daysBetween(addDays(y, -6), y).map((d) => storeDaySales(store, d));
      const sum = L.reduce((a, b) => a + b, 0);
      return {
        ...base,
        status: 'DONE',
        link: `/sales?store=${store.id}`,
        answer: `${shortName(store)} 최근 7일 매출은 ${man(sum)}이에요 (하루 평균 ${man(Math.round(sum / 7))}).\n\n- 가장 많이 판 날: ${man(Math.max(...L))}\n- 가장 적게 판 날: ${man(Math.min(...L))}\n\n주말 매출이 평일보다 약 40% 높아요. 많이 팔린 메뉴는 쭈꾸미삼겹 · 쭈꾸미우삼겹 · 깍두기볶음밥 순이에요.`,
      };
    }
    return { ...base, status: 'DONE', link: '/sales?tab=daily', answer: salesAnswer() };
  }
  if (/리뷰/.test(t))
    return { ...base, status: 'DONE', link: '/mkt/reply', answer: '최근 7일 리뷰는 184개 · 평균 4.7점이에요.\n\n- 좋은 말: "쭈꾸미가 탱글해요", "깍두기볶음밥 꼭 드세요", "직원분이 친절해요"\n- 아쉬운 말: "웨이팅이 길어요", "양념이 조금 매워요"\n\n답글 기다리는 리뷰 6개는 리뷰 화면에서 초안을 만들어 둘게요.' };
  if (/뉴스|소식/.test(t))
    return {
      ...base,
      status: 'DONE',
      answer: '오늘 눈여겨볼 소식이에요.\n\n1. 외식 물가 상승률 11월 2.9% — 3개월 연속 둔화\n2. 겨울 제철 쭈꾸미 마케팅 경쟁 시작, 경쟁 브랜드 2곳이 신메뉴 출시\n3. 소상공인 배달비 지원사업 2027년 1월 접수 시작',
      sources: [
        { title: '11월 외식 물가 2.9%… 상승세 둔화', url: 'https://news.example.com/economy/2026-1217' },
        { title: '쭈꾸미 프랜차이즈 겨울 신메뉴 경쟁', url: 'https://news.example.com/food/2026-1216' },
      ],
    };
  if (/날씨/.test(t)) return { ...base, status: 'DONE', answer: '오늘 안성은 맑고 최저 -5도, 최고 4도예요. 내일 오후부터 눈 소식이 있어 배달 주문이 늘 수 있어요.', sources: [{ title: '기상청 동네예보 · 안성시', url: 'https://www.weather.go.kr/' }] };
  if (/브리핑/.test(t)) return { ...base, status: 'DONE', link: '/', answer: (CHAT[0].answer ?? '').replace('좋은 아침이에요', '안녕하세요') };
  return {
    ...base,
    status: 'DONE',
    answer: `"${t.slice(0, 40)}"에 대해 정리해 봤어요.\n\n- 최근 30일 데이터 기준으로 보면 전 매장 평균은 안정적이에요.\n- 더 자세히 보시려면 매장 이름이나 기간을 함께 말씀해 주세요.\n\n예: "동탄호수점 지난달 매출", "이번 주 발주 안 한 매장"`,
  };
}

function settleChat() {
  const now = Date.now();
  for (const it of CHAT) {
    const f = CHAT_FINAL.get(it.id);
    if (it.status === 'RUNNING' && f && now >= f.at) {
      Object.assign(it, f.done);
      CHAT_FINAL.delete(it.id);
    }
  }
}

function runChat(id: string): ChatItem {
  const it = CHAT.find((x) => x.id === id);
  if (!it) throw new Error('없는 대화예요');
  const a = it.action;
  it.status = 'DONE';
  it.doneAt = new Date().toISOString();
  if (a?.kind === 'order') {
    it.answer = `${a.storeName.replace('안성깍두기 ', '')} 발주를 넣었어요. 품목 ${a.items.length}개 · 합계 ${won(a.items.reduce((t, i) => t + (PRODUCTS.find((p) => p.id === i.productId)?.price ?? 0) * i.qty, 0))}. 발주 번호 PO-${ymd().replace(/-/g, '')}-${rint(id, 100, 999)}`;
    it.link = '/logi';
  } else if (a?.kind === 'calendar') {
    it.answer = `캘린더에 '${a.title}' 일정을 넣었어요 (${a.start.replace('T', ' ')}).`;
    it.link = '/cal';
  } else it.answer = it.answer ?? '처리했어요.';
  return it;
}

// ════════════════════════════════════════════════════════════
// 깍두기 상담 (ai/consult)
// ════════════════════════════════════════════════════════════
interface ConsultFile {
  id: string;
  name: string;
  mime: string;
  size: number;
}
interface ConsultItem {
  id: string;
  topic: string;
  text: string;
  files: ConsultFile[];
  status: 'RUNNING' | 'DONE' | 'FAILED';
  answer: string | null;
  sources: ChatSource[];
  createdAt: string;
  doneAt: string | null;
}

const LAW = { title: '가맹사업거래의 공정화에 관한 법률', url: 'https://www.law.go.kr/법령/가맹사업거래의공정화에관한법률' };
const LAW_DEC = { title: '가맹사업법 시행령', url: 'https://www.law.go.kr/법령/가맹사업거래의공정화에관한법률시행령' };
const KIPO = { title: '특허청 상표 출원 안내', url: 'https://www.kipo.go.kr/' };
const FTC = { title: '공정거래위원회 가맹사업 정보제공시스템', url: 'https://franchise.ftc.go.kr/' };

const SEED_CONSULT: [string, string, ConsultFile[], ConsultItem['status'], string, ChatSource[], number, number][] = [
  // 주제, 질문, 첨부, 상태, 답, 출처, 며칠 전, 시
  [
    '일반',
    '가맹점 모집 광고 문구 아이디어 3개 줘',
    [],
    'DONE',
    '안성깍두기 가맹점 모집 문구 3가지예요.\n\n1. **"쭈꾸미 하나로 7년, 폐점률 한 자릿수"** — 안정성을 앞세운 문구. 실제 폐점률 수치와 함께 쓰면 신뢰가 올라가요.\n2. **"원팩 하나면 주방이 쉬워집니다"** — 조리 간편성. 초보 창업자 대상 광고에 잘 맞아요.\n3. **"점심은 정식, 저녁은 회식 — 하루 두 번 매출"** — 점심 · 저녁 매출 구조를 보여 주는 문구.\n\n주의할 점:\n- 예상 매출 · 수익을 광고에 쓰려면 가맹사업법 제9조에 따라 근거 자료를 서면으로 갖춰야 해요.\n- "업계 1위" 같은 최상급 표현은 객관적 근거가 없으면 표시광고법 위반 소지가 있어요.',
    [LAW],
    -6,
    10,
  ],
  [
    '일반',
    '쭈꾸미 원가가 오를 때 가맹점 공급가 조정은 어떻게 해?',
    [],
    'DONE',
    '공급가를 올릴 때는 이 순서를 권해요.\n\n1. **원가 근거 정리** — 산지 시세 · 가공비 · 물류비 변동을 표로 남겨요.\n2. **가맹계약서 확인** — 공급가 변경 조항과 사전 통지 기간(보통 30일)을 확인해요.\n3. **점주 협의** — 가맹점사업자단체가 있으면 협의 요청에 성실히 응해야 해요(가맹사업법 제14조의2).\n4. **서면 통지** — 변경 품목 · 금액 · 적용일 · 사유를 문서로 보내요.\n5. **정보공개서 변경등록** — 필수품목 가격 산정 방식이 바뀌면 변경등록 대상인지 확인해요.\n\n| 단계 | 기한 | 리스크 |\n|---|---|---|\n| 원가 근거 정리 | 즉시 | 하 |\n| 점주 통지 | 적용 30일 전 | 중 |\n| 정보공개서 변경등록 | 사유 발생 후 120일 안 | 상 |',
    [LAW, LAW_DEC],
    -3,
    15,
  ],
  [
    '특허·상표',
    '서브브랜드 상표 출원은 언제, 어떤 분류로 해야 해?',
    [],
    'DONE',
    '이름을 정하자마자, 간판 · 광고를 만들기 **전에** 출원하는 게 안전해요. 한국은 먼저 출원한 사람이 권리를 갖는 선출원주의예요.\n\n꼭 넣을 분류:\n- **제43류** 음식점업 · 식당 체인 서비스업 (핵심)\n- **제35류** 프랜차이즈 사업 관리업 · 가맹점 모집업\n- **제29류 · 제30류** 소스 · 가공식품을 직접 팔 계획이면\n\n비용은 분류당 출원료 약 6만 원 + 등록료 약 21만 원이에요. 심사는 보통 12~14개월 걸리고, 우선심사를 신청하면 2~3개월로 줄어요.',
    [KIPO],
    -9,
    11,
  ],
  [
    '특허·상표',
    '비슷한 상호를 쓰는 가게가 있을 때 대응 순서 (간판 사진 첨부)',
    [{ id: 'cf-01', name: '유사상호_간판.jpg', mime: 'image/jpeg', size: 1_840_000 }],
    'DONE',
    '사진 속 간판 "안성깍뚜기 쭈꾸미"는 우리 등록상표 "안성깍두기"와 발음이 같고 업종도 같아서 **혼동 가능성이 높아요.**\n\n대응 순서:\n1. 증거 남기기 — 간판 · 메뉴판 · 영수증 · 온라인 지도 화면을 날짜와 함께 저장\n2. 내용증명 발송 — 상표권 침해 사실과 사용 중지 요청 (2~4주 기한)\n3. 응하지 않으면 — 상표권 침해금지 가처분 또는 특허청 심판 검토\n\n| 항목 | 판단 | 위험도 |\n|---|---|---|\n| 외관 유사 | 한 글자 다름 | 중 |\n| 호칭 유사 | 발음 동일 | 상 |\n| 업종 동일 | 쭈꾸미 음식점 | 상 |',
    [KIPO],
    -2,
    16,
  ],
  [
    '법적 이슈',
    '필수품목을 지정할 때 지켜야 할 기준은?',
    [],
    'DONE',
    '필수품목은 **브랜드 동일성 유지에 꼭 필요한 것만** 지정할 수 있어요.\n\n지켜야 할 것:\n- 가맹계약서에 품목 · 공급가 산정 방식 · 변경 절차를 적기 (2025년 개정 시행)\n- 정보공개서에 차액가맹금 규모를 공개하기\n- 시중에서 같은 품질로 쉽게 살 수 있는 일반 공산품(예: 일회용 장갑 · 세제)은 지정하지 않기\n\n안성깍두기라면 쭈꾸미 원팩 · 양념 소스 · 깍두기는 레시피 동일성 근거가 충분해요. 포장 용기는 로고가 인쇄된 것만 필수로 두는 게 안전해요.',
    [LAW, FTC],
    -5,
    14,
  ],
  [
    '법적 이슈',
    '정보공개서 변경등록은 언제까지 해야 해?',
    [],
    'FAILED',
    '법령 정보를 찾는 중에 연결이 끊겼어요. 다시 시도해 주세요.',
    [],
    -1,
    17,
  ],
  [
    '가맹점 분쟁',
    '로열티를 3개월째 안 내는 가맹점, 어떻게 대응해?',
    [],
    'DONE',
    '바로 해지하면 안 되고, 가맹사업법 제14조 절차를 따라야 해요.\n\n1. **사실 확인 · 협의** — 미납 사유(매출 급감 · 분쟁 등)를 먼저 들어요.\n2. **서면 독촉** — 2개월 이상 유예 기간을 주고, 고치지 않으면 해지한다는 사실을 **2회 이상** 서면으로 알려요.\n3. **해지 통지** — 유예 기간이 지나도 고치지 않으면 해지할 수 있어요.\n\n| 대응 | 기간 | 위험도 |\n|---|---|---|\n| 즉시 해지 | - | 상 |\n| 공급 중단 | 사전 통지 없이 | 상 |\n| 서면 독촉 2회 후 해지 | 2개월+ | 하 |\n\n분할 납부 합의서를 받아 두면 관계를 유지하면서 채권도 확보할 수 있어요.',
    [LAW],
    -4,
    9,
  ],
  [
    '가맹점 분쟁',
    '근처 출점 때문에 영업지역 침해라고 항의하면?',
    [],
    'DONE',
    '계약서에 정한 영업지역 **안**에 같은 브랜드 직영 · 가맹점을 내면 침해예요(가맹사업법 제12조의4). 영업지역 **밖**이면 침해는 아니지만, 매출 영향이 크면 분쟁 조정 대상이 될 수 있어요.\n\n지금 할 일:\n- 상권 분석 화면에서 두 매장 영업지역 경계를 확인\n- 기존 점주 매출 변화 자료 준비\n- 상생 방안(광고비 지원 · 일정 기간 로열티 감면) 제안 검토',
    [LAW],
    -1,
    11,
  ],
  [
    '서브브랜드',
    '서브브랜드를 같은 법인으로 할지 별도 법인으로 할지',
    [],
    'DONE',
    '| 구분 | 같은 법인 | 별도 법인 |\n|---|---|---|\n| 설립 비용 · 시간 | 적음 | 설립비 · 회계 비용 추가 |\n| 정보공개서 | 브랜드별로 따로 등록 | 따로 등록 |\n| 위험 분리 | 안 됨 (한쪽 분쟁이 전체에) | 됨 |\n| 투자 · 매각 | 어려움 | 쉬움 |\n\n초기 1~2년은 같은 법인으로 시작해 검증하고, 가맹점 20곳이 넘으면 분리하는 방식이 많이 쓰여요. 단, 가맹 1호점을 받기 전에 직영 1년 운영 요건(2024년 시행)을 채워야 해요.',
    [LAW, FTC],
    -7,
    15,
  ],
  [
    '계약서 검토',
    '첨부한 계약서에서 위험 조항 찾아줘',
    [
      { id: 'cf-02', name: '안성깍두기_가맹계약서_2027.pdf', mime: 'application/pdf', size: 2_460_000 },
      { id: 'cf-03', name: '부속합의서.pdf', mime: 'application/pdf', size: 612_000 },
    ],
    'DONE',
    '계약서 42개 조항 중 손볼 곳 5개를 찾았어요.\n\n| 조항 | 내용 | 위험도 | 수정 제안 |\n|---|---|---|---|\n| 제8조 3항 | 공급가 변경을 "본사가 정한다" | 상 | 산정 방식 · 30일 전 통지 명시 |\n| 제12조 | 영업지역 "반경 약 500m" | 상 | 지도 첨부 · 행정동 단위로 명확히 |\n| 제17조 | 광고비 일방 부과 | 중 | 가맹점 50% 이상 동의 절차 추가 |\n| 제23조 | 해지 시 위약금 월 매출 6개월분 | 중 | 표준계약서 수준(3개월)으로 |\n| 부속 제4조 | 인테리어 업체 지정 | 하 | 복수 업체 중 선택 가능하게 |\n\n표준가맹계약서(외식업)와 다른 부분은 제8조 · 제12조가 가장 커요.',
    [LAW, FTC],
    -2,
    10,
  ],
  [
    '기타',
    '위생점검 전에 매장에서 챙길 체크리스트',
    [],
    'DONE',
    '위생점검 체크리스트예요.\n\n- 냉장 5℃ 이하 · 냉동 -18℃ 이하 온도 기록지\n- 쭈꾸미 해동 기록 (해동 일시 · 사용 기한 라벨)\n- 조리 종사자 보건증 (1년 이내)\n- 원산지 표시판 (쭈꾸미 · 돼지고기 · 쌀 · 배추 · 고춧가루)\n- 소비기한 지난 소스 · 양념 폐기\n- 후드 · 덕트 기름때 청소 기록\n- 손 씻는 곳 비누 · 페이퍼타월\n\n점주 포털 공지로 보내 드릴까요?',
    [{ title: '식품의약품안전처 위생점검 안내', url: 'https://www.mfds.go.kr/' }],
    -8,
    13,
  ],
  [
    '기타',
    '원산지 표시 위반 시 과태료 기준',
    [{ id: 'cf-04', name: '메뉴판_원산지.png', mime: 'image/png', size: 980_000 }],
    'DONE',
    '사진 속 메뉴판은 쭈꾸미 원산지("베트남산")는 잘 적혀 있지만, **깍두기 무 · 고춧가루** 원산지가 빠져 있어요.\n\n과태료 (농수산물 원산지표시법):\n- 표시 안 함: 품목당 30만 원부터, 1년 안에 다시 걸리면 60만 · 100만 원\n- 거짓 표시: 7년 이하 징역 또는 1억 원 이하 벌금\n\n메뉴판 하단에 "깍두기(무: 국내산, 고춧가루: 중국산)"처럼 추가해 주세요.',
    [{ title: '농수산물의 원산지 표시 등에 관한 법률', url: 'https://www.law.go.kr/법령/농수산물의원산지표시등에관한법률' }],
    0,
    9,
  ],
];

const CONSULT: ConsultItem[] = SEED_CONSULT.map(([topic, text, files, status, answer, sources, d, hh], i) => ({
  id: `cs-${pad(i + 1)}`,
  topic,
  text,
  files,
  status,
  answer,
  sources,
  createdAt: iso(d, hh, (i * 7) % 60),
  doneAt: iso(d, hh, ((i * 7) % 60) + 1),
}));
const CONSULT_FILES = new Map<string, ConsultFile>();
const CONSULT_FINAL = new Map<string, number>();

function consultAnswer(topic: string, text: string, files: ConsultFile[]) {
  const head = files.length ? `올려 주신 ${files.map((f) => f.name).join(' · ')}을(를) 살펴봤어요.\n\n` : '';
  const body: Record<string, string> = {
    '계약서 검토':
      '| 조항 | 내용 | 위험도 | 수정 제안 |\n|---|---|---|---|\n| 제5조 | 계약 기간 자동 연장 없음 | 중 | 10년 갱신요구권 명시 |\n| 제9조 | 공급가 일방 변경 | 상 | 산정 방식 · 통지 기간 추가 |\n| 제21조 | 경업금지 3년 | 하 | 1년 · 반경 제한으로 축소 |',
    '법적 이슈': '관련 기준을 정리했어요.\n\n- 가맹사업법과 시행령에서 정한 절차를 먼저 따르세요.\n- 서면으로 남기는 것이 분쟁 때 가장 중요한 근거가 돼요.\n- 기한이 있는 의무(변경등록 · 통지)는 캘린더에 넣어 두는 걸 권해요.',
  };
  return (
    head +
    (body[topic] ??
      `"${text.slice(0, 40)}"에 대한 답이에요.\n\n1. **현재 상황 정리** — 관련 자료와 기록을 먼저 모아요.\n2. **선택지 비교** — 비용 · 시간 · 위험을 나란히 놓고 봐요.\n3. **실행** — 점주 · 담당자에게 서면으로 공유해요.\n\n더 구체적으로 알려 주시면 매장 상황에 맞춰 다시 정리해 드릴게요.`)
  );
}
function settleConsult() {
  const now = Date.now();
  for (const it of CONSULT) {
    const at = CONSULT_FINAL.get(it.id);
    if (it.status === 'RUNNING' && at && now >= at) {
      it.status = 'DONE';
      it.answer = consultAnswer(it.topic, it.text, it.files);
      it.sources = it.topic === '특허·상표' ? [KIPO] : it.topic === '일반' || it.topic === '기타' ? [] : [LAW];
      it.doneAt = new Date().toISOString();
      CONSULT_FINAL.delete(it.id);
    }
  }
}

// ════════════════════════════════════════════════════════════
// 음성 기록 · 사용량 (ai/voice-log · ai/usage)
// ════════════════════════════════════════════════════════════
interface VoiceUseRow {
  engine: 'sr' | 'stt';
  device: string;
  wake: number;
  tap: number;
  cmd: number;
  dictate: number;
  empty: number;
  close: number;
  again: number;
  fix: number;
  fixCer: number | null;
}
interface VoiceTestRun {
  runId: string;
  at: string;
  userName: string;
  engine: 'sr' | 'stt';
  device: string;
  place: string;
  n: number;
  ok: number;
  cer: number | null;
  cerFixed: number | null;
  wakeN: number;
  wakeOk: number;
  ms: number | null;
}
interface VoiceSummary {
  days: number;
  scope: 'all' | 'mine';
  use: VoiceUseRow[];
  tests: VoiceTestRun[];
}
interface VoiceLogRow {
  at: string;
  userName: string;
  kind: string;
  engine: string;
  device: string | null;
  raw: string | null;
  fixed: string | null;
  expected: string | null;
  ok: boolean | null;
  cer: number | null;
  cerFixed: number | null;
  ms: number | null;
  runId: string | null;
  place: string | null;
}

const DEVICES: ['sr' | 'stt', string][] = [
  ['sr', '안드로이드 앱'],
  ['sr', 'PC 크롬'],
  ['stt', '아이폰 앱'],
  ['stt', '아이폰 사파리'],
  ['sr', '갤럭시 탭 크롬'],
];
const PLACES_V = ['본사 사무실', '차 안 (운전 중)', '매장 주방', '조용한 회의실', '매장 홀 (손님 많음)'];
const CMDS = ['오늘 매출 알려줘', '어제 리뷰 몇 개야', '발주 안 한 매장 어디야', '동탄호수점 이번 주 매출', '내일 오후 두 시 미팅 잡아줘', '오늘 날씨 어때', '브리핑 해줘', '평택고덕점 쭈꾸미 원팩 열 개 발주'];

function voiceSummary(days: number): VoiceSummary {
  const k = days / 30;
  const use: VoiceUseRow[] = DEVICES.map(([engine, device], i) => {
    const s = `${engine}${device}`;
    const wake = Math.max(2, Math.round(rint(s + 'w', 40, 160) * k));
    const tap = Math.max(1, Math.round(rint(s + 't', 8, 50) * k));
    const cmd = Math.round((wake + tap) * (0.82 + rand(s + 'c') * 0.1));
    const dictate = Math.max(1, Math.round(rint(s + 'd', 10, 70) * k));
    return {
      engine,
      device,
      wake,
      tap,
      cmd,
      dictate,
      empty: Math.round((cmd + dictate) * (0.03 + rand(s + 'e') * 0.07)),
      close: Math.round(wake * (0.02 + rand(s + 'cl') * 0.06)),
      again: Math.round((cmd + dictate) * (0.01 + rand(s + 'a') * 0.04)),
      fix: Math.round((cmd + dictate) * (0.04 + rand(s + 'f') * 0.08)),
      fixCer: i === 4 ? null : round(0.08 + rand(s + 'fc') * 0.18, 3),
    };
  });
  const nTests = Math.max(3, Math.min(14, Math.round(days / 6)));
  const tests: VoiceTestRun[] = Array.from({ length: nTests }, (_, i) => {
    const [engine, device] = DEVICES[i % DEVICES.length];
    const s = `vt${i}`;
    const n = 20;
    const ok = rint(s + 'ok', engine === 'sr' ? 15 : 13, 20);
    const cer = round(0.03 + rand(s + 'c') * 0.12, 3);
    return {
      runId: `vt-${pad(i + 1)}`,
      at: iso(-Math.round((i * days) / nTests) - 1, 10 + (i % 8), (i * 17) % 60),
      userName: HQ_PEOPLE[i % 4].name,
      engine,
      device,
      place: PLACES_V[i % PLACES_V.length],
      n,
      ok,
      cer,
      cerFixed: round(cer * (0.4 + rand(s + 'cf') * 0.3), 3),
      wakeN: i === 2 ? 0 : 5,
      wakeOk: rint(s + 'wk', 3, 5),
      ms: i === 3 ? null : rint(s + 'ms', 600, 2400),
    };
  });
  return { days, scope: 'all', use, tests };
}

function voiceLog(days: number): VoiceLogRow[] {
  const KINDS = ['wake', 'tap', 'cmd', 'dictate', 'empty', 'close', 'again', 'fix', 'test'];
  const n = Math.min(400, days * 6);
  return Array.from({ length: n }, (_, i) => {
    const s = `vl${i}`;
    const kind = KINDS[i % KINDS.length];
    const [engine, device] = DEVICES[rint(s + 'dv', 0, DEVICES.length - 1)];
    const cmd = pick(s + 'c', CMDS);
    const isTest = kind === 'test';
    const raw = kind === 'empty' ? '' : kind === 'wake' ? '깍두기야' : kind === 'close' ? '잘못 불렀어' : kind === 'again' ? '다시 말해 줘' : kind === 'fix' ? cmd.replace('매출', '매춘').replace('발주', '발주우') : cmd;
    const cer = isTest || kind === 'fix' ? round(rand(s + 'cer') * 0.2, 3) : null;
    return {
      at: iso(-Math.floor((i / n) * days), 8 + (i % 12), (i * 7) % 60),
      userName: HQ_PEOPLE[i % HQ_PEOPLE.length].name,
      kind,
      engine,
      device,
      raw,
      fixed: kind === 'fix' ? cmd : null,
      expected: isTest ? cmd : kind === 'dictate' ? 'dictate' : null,
      ok: isTest ? rand(s + 'ok') > 0.2 : null,
      cer,
      cerFixed: cer == null ? null : round(cer * 0.5, 3),
      ms: rint(s + 'ms', 500, 2600),
      runId: isTest ? `vt-${pad((i % 5) + 1)}` : null,
      place: isTest ? PLACES_V[i % PLACES_V.length] : null,
    };
  });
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

const dayCalls = (d: string) => (d > ymd() ? 0 : Math.round(rint('ai' + d, 38, 95) * (new Date(`${d}T00:00:00Z`).getUTCDay() % 6 === 0 ? 0.55 : 1)));
const PER_CALL_USD = 0.064;
const sumOf = (n: number, usd: number, seed: string): Sum => ({
  n,
  input: Math.round(n * (2_400 + rand(seed + 'i') * 1_800)),
  output: Math.round(n * (620 + rand(seed + 'o') * 500)),
  cache: Math.round(n * (18_000 + rand(seed + 'c') * 9_000)),
  cacheWrite: Math.round(n * (3_200 + rand(seed + 'w') * 2_000)),
  usd: round(usd, 4),
  estimated: Math.round(n * 0.04),
});
function usage(days: number): Usage {
  const today = ymd();
  const byDay = daysBetween(addDays(today, -(days - 1)), today).map((date) => {
    const n = dayCalls(date);
    return { date, n, usd: round(n * PER_CALL_USD * (0.8 + rand('u' + date) * 0.45), 3) };
  });
  const N = byDay.reduce((t, x) => t + x.n, 0);
  const U = byDay.reduce((t, x) => t + x.usd, 0);
  const split = <K extends string>(keys: readonly K[], w: readonly number[], seed: string) => {
    const W = w.reduce((a, b) => a + b, 0);
    return keys.map((key, i) => ({ key, ...sumOf(Math.round((N * w[i]) / W), (U * w[i]) / W, seed + key) }));
  };
  const mDays = daysBetween(`${ym()}-01`, today);
  const mN = mDays.reduce((t, d) => t + dayCalls(d), 0);
  const mU = mDays.reduce((t, d) => t + dayCalls(d) * PER_CALL_USD, 0);
  const tN = dayCalls(today);
  const userW = [0.34, 0.2, 0.12, 0.1, 0.05, 0.04, 0.15];
  const userKeys = [...HQ_PEOPLE.map((p) => p.id), 'auto'] as const;
  return {
    days,
    today,
    krw: 1450,
    total: sumOf(N, U, 'total'),
    today_: sumOf(tN, tN * PER_CALL_USD, 'today'),
    month: { ...sumOf(mN, mU, 'month'), projectedUsd: round((mU / mDays.length) * lastDay(ym()), 2) },
    byTask: split(['chat', 'review.reply-draft', 'consult', 'office', 'review.analysis', 'briefing.summary', 'comment.reply-draft', 'post.caption', 'report.summary'], [0.31, 0.19, 0.13, 0.1, 0.09, 0.07, 0.05, 0.04, 0.02], 'task'),
    byModel: split(['claude-sonnet-4-5', 'claude-opus-4-5', 'claude-haiku-4-5'], [0.62, 0.23, 0.15], 'model'),
    byUser: split(userKeys, userW, 'user').map((r) => ({ ...r, name: HQ_PEOPLE.find((p) => p.id === r.key)?.name ?? '자동 · 루틴' })),
    byDay,
    avgSec: 14,
    jobs: { done: N - Math.round(N * 0.015), failed: Math.round(N * 0.015), queued: 2 },
    limit: { n: days >= 30 ? 3 : 1, last: iso(-2, 21, 40), pausedNow: false, until: null },
    lastLocal: ago(4),
    tts: {
      on: true,
      month: ym(),
      tiers: [
        { tier: 'wavenet', label: 'WaveNet', free: 4_000_000, used: 3_870_000 },
        { tier: 'neural2', label: 'Neural2', free: 1_000_000, used: 412_300 },
        { tier: 'chirp3hd', label: 'Chirp 3 HD', free: 1_000_000, used: 0 },
        { tier: 'standard', label: 'Standard', free: 4_000_000, used: 0 },
      ],
    },
  };
}

// ════════════════════════════════════════════════════════════
// AI 본사 (office/feed) — admin/public/office/screen.html liveIngest 가 읽는 모양
// ════════════════════════════════════════════════════════════
interface OfficeFile {
  id: string;
  name: string;
  mime: string;
  url: string;
  full?: string;
}
interface OfficeTask {
  id: string;
  title: string;
  team: string;
  role: string;
  status: 'queued' | 'working' | 'done' | 'check' | 'approval' | 'cancel';
  at: string;
  doneAt: string;
  okAt: string;
  decidedBy: string;
  by: string;
  kind: 'routine' | 'approval' | 'order';
  note: string;
  result: string;
  log: { at: string; type: string; text: string; who: string; files?: OfficeFile[] }[];
  images?: OfficeFile[];
  versions?: { v: number; at: string; by: string; note: string; result: string; images: OfficeFile[] }[];
  v?: number;
}
interface OfficeAppr {
  no: number;
  ref: string;
  title: string;
  team: string;
  status: 'wait' | 'ok' | 'cancel';
  act: boolean;
  decidedBy: string;
  at: string;
  okAt: string;
  v: number;
  edited?: boolean;
}
interface OfficeComment {
  at: string;
  by: string;
  text: string;
  files: OfficeFile[];
}

const OFFICE_ORDERS: OfficeTask[] = [];
const OFFICE_COMMENTS: Record<string, OfficeComment[]> = {};
const OFFICE_DECIDED = new Map<string, 'ok' | 'cancel'>();

function officeFeed() {
  // 오늘 0시(KST)부터 지금까지 사이에 시각을 둔다 (화면이 '오늘' 것만 보여 준다)
  const now = Date.now();
  const midnight = Date.parse(`${ymd()}T00:00:00+09:00`);
  const span = Math.max(30 * 60_000, now - midnight - 5 * 60_000);
  const T = (f: number) => kstStamp(midnight + Math.round(span * f));
  const ceo = `${ME_HQ.name}`;
  const pic = (seed: string, label: string): OfficeFile => ({ id: `of-${seed}`, name: `${label}.png`, mime: 'image/png', url: img(seed, label, 480, 480), full: img(seed, label, 1080, 1080) });

  const base: [string, string, string, OfficeTask['status'], OfficeTask['kind'], string, string, number][] = [
    // 제목, 팀, 역할, 상태, 종류, 지시, 결과, 시각(오늘 중 비율)
    ['매일 아침 매출 집계 · 오늘 3회', '매출팀', '일 매출', 'done', 'routine', '루틴', '어제 전체 매출 5,630만 원 · 지난주 대비 +4.2% · 20개 매장 POS 수집 완료', 0.05],
    ['네이버 플레이스 리뷰 수집', '리뷰팀', '플레이스 리뷰', 'done', 'routine', '루틴', '새 리뷰 27개 수집 · 별점 2점 이하 1개 (천안불당점)', 0.08],
    ['인스타 댓글 수집', '리뷰팀', '인스타 댓글', 'check', 'routine', '루틴', '실패: 송도센트럴점 인스타 토큰 만료 — Meta 토큰을 다시 넣어 주세요', 0.1],
    ['경쟁사 신메뉴 모니터링', '리서치팀', '경쟁사 분석', 'done', 'routine', '자동', '진돗가비불쭈꾸미 겨울 한정 "쭈꾸미전골" 출시 · 가격 15,900원', 0.14],
    ['발주 마감 알림 확인', '매출팀', '발주 현황', 'done', 'routine', '루틴', '14시 마감 기준 미발주 3곳 (수원인계 · 오산세교 · 아산배방) 알림톡 발송', 0.2],
    ['천안불당점 2점 리뷰 답글', '리뷰팀', '플레이스 리뷰', 'approval', 'approval', '이수민 지시', '소중한 의견 감사합니다, 고객님. 쭈꾸미가 질기게 느껴지셨다니 정말 죄송해요. 조리 시간을 다시 확인하고 직원 교육을 마쳤어요.', 0.26],
    ['12월 연말 이벤트 인스타 게시물', 'SNS팀', '인스타그램', 'approval', 'approval', '김하늘 지시', '🎄 연말엔 쭈꾸미! 12/20~12/31 4인 세트 주문 시 깍두기볶음밥 무료. #안성깍두기 #연말모임', 0.3],
    ['겨울 신메뉴 포스터 시안', '디자인팀', '메뉴판·포스터', 'approval', 'approval', '대표 지시', '쭈꾸미왕새우 포스터 A안 · B안. A안은 빨간 배경 · 큰 사진, B안은 흰 배경 · 가격 강조.', 0.34],
    ['네이버 플레이스 소식 등록', 'SNS팀', '네이버플레이스', 'done', 'approval', '김하늘 지시', '전 매장 플레이스 소식에 연말 이벤트 등록 완료 (18개 매장)', 0.4],
    ['가맹점 11월 로열티 정산표', '회계팀', '가맹 정산', 'done', 'approval', '최유리 지시', '가맹 13개 매장 11월 로열티 합계 1,284만 원 · 미납 1곳 (대전둔산점)', 0.45],
    ['동탄호수점 댓글 답글', '리뷰팀', '인스타 댓글', 'cancel', 'approval', '자동', '말투가 너무 딱딱해요 · 반려', 0.48],
    ['"쭈꾸미 맛집" 키워드 순위 리포트', '리서치팀', '키워드', 'done', 'order', `${ceo} · 화면`, '네이버 "평택 쭈꾸미" 3위 → 2위, "동탄 쭈꾸미 맛집" 5위 유지. 블로그 리뷰 12건 늘었어요.', 0.52],
    ['홈페이지 가맹 문의 폼 개선', 'AI·홈페이지팀', '홈페이지', 'working', 'order', `${ceo} · 채팅`, '', 0.6],
    ['깍두기 AI 답변 말투 다듬기', 'AI·홈페이지팀', '깍두기 AI', 'queued', 'order', `${ceo} · 화면`, 'AI 가 가져가길 기다리는 중', 0.66],
    ['12월 메뉴별 판매 분석', '매출팀', '메뉴 판매', 'working', 'order', '박진수 지시', '', 0.7],
    ['스레드 연말 게시글', 'SNS팀', '스레드', 'done', 'approval', '김영진 지시', '올해도 안성깍두기를 찾아 주셔서 감사합니다. 연말 모임은 쭈꾸미로! 🦑', 0.74],
    ['월말 지출 정리', '회계팀', '월말 정산', 'working', 'routine', '루틴', '', 0.8],
    ['브랜드 로고 다크 버전', '디자인팀', '브랜딩', 'done', 'order', `${ceo} · 지시`, '검정 배경용 흰색 로고 PNG · SVG 만들었어요.', 0.85],
    ['광고비 지출 내역 정리', '회계팀', '지출·비용', 'done', 'routine', '자동', '이번 달 광고비 384만 원 (네이버 61% · 인스타 39%)', 0.9],
  ];

  const tasks: OfficeTask[] = base.map(([title, team, role, status, kind, by, result, f], i) => {
    const id = `of-${pad(i + 1)}`;
    const decided = OFFICE_DECIDED.get(id);
    const st: OfficeTask['status'] = decided ? (decided === 'ok' ? 'done' : 'cancel') : status;
    const at = T(f);
    const doneAt = st === 'queued' || st === 'working' ? '' : T(Math.min(0.99, f + 0.03));
    const okAt = kind === 'approval' && (st === 'done' || st === 'cancel') ? T(Math.min(0.995, f + 0.06)) : '';
    const t: OfficeTask = {
      id,
      title,
      team,
      role,
      status: st,
      at,
      doneAt,
      okAt,
      decidedBy: okAt ? pick(id, ['안지훈', '이수민']) : '',
      by,
      kind,
      note: kind === 'routine' && st === 'check' ? '실패 1회' : kind === 'order' ? '처리: Claude (맥미니)' : '',
      result,
      log: [
        { at, type: 'start', text: kind === 'routine' ? '자동 시작' : '지시 접수', who: by.replace(/ ·.*| 지시/, '') },
        ...(doneAt ? [{ at: doneAt, type: st === 'check' ? 'reject' : 'done', text: st === 'check' ? '확인 필요' : kind === 'approval' ? '결재 요청' : '완료', who: team }] : []),
        ...(okAt ? [{ at: okAt, type: st === 'cancel' ? 'reject' : 'ok', text: st === 'cancel' ? '반려' : '승인', who: '안지훈' }] : []),
      ],
    };
    if (title.includes('포스터')) {
      t.images = [pic('poster-a', '포스터 A안'), pic('poster-b', '포스터 B안')];
      t.v = 2;
      t.versions = [
        { v: 1, at: T(f - 0.04), by: '디자인팀', note: '첫 시안', result: '쭈꾸미왕새우 포스터 1차 시안', images: [pic('poster-v1', '포스터 1차')] },
        { v: 2, at, by: '디자인팀', note: '가격 글씨 키움', result, images: t.images },
      ];
    }
    if (title.includes('인스타 게시물')) t.images = [pic('insta-xmas', '연말 이벤트')];
    if (title.includes('로고')) t.images = [pic('logo-dark', '다크 로고')];
    return t;
  });

  const all = [...tasks, ...OFFICE_ORDERS];
  const approvals: OfficeAppr[] = all
    .filter((t) => t.kind === 'approval')
    .map((t, i) => ({
      no: i + 1,
      ref: t.id,
      title: t.title,
      team: t.team,
      status: t.status === 'approval' || t.status === 'check' ? 'wait' : t.status === 'cancel' ? 'cancel' : 'ok',
      act: true,
      decidedBy: t.decidedBy,
      at: t.at,
      okAt: t.okAt,
      v: t.v ?? 1,
      edited: t.id === 'of-16',
    }));

  const comments: Record<string, OfficeComment[]> = {
    'of-08': [
      { at: T(0.36), by: '안지훈', text: 'A안이 좋은데 가격 글씨를 조금 더 키워 주세요', files: [] },
      { at: T(0.37), by: '디자인팀', text: '가격 글씨 키운 v2 올렸어요', files: [pic('poster-b', '포스터 B안')] },
    ],
    'of-13': [{ at: T(0.62), by: '안지훈', text: '모바일에서 전화번호 칸이 먼저 오게 해 주세요', files: [] }],
    'of-12': [{ at: T(0.55), by: '이수민', text: '다음 주에도 같은 리포트 부탁해요', files: [] }],
    ...OFFICE_COMMENTS,
  };
  return { updated: kstStamp(now), tasks: all, approvals, comments };
}

const OFFICE_FILES = new Map<string, { name: string; mime: string }>();

// ════════════════════════════════════════════════════════════
// 경로
// ════════════════════════════════════════════════════════════
export const routes: Route[] = [
  // ── 상권 ──
  get('areas', () => AREAS),
  post('areas', (ctx: Ctx) => {
    const a = areaFromBody(ctx.body ?? {});
    AREAS.unshift(a);
    return a;
  }),
  patch('areas/:id', (ctx: Ctx) => {
    const i = AREAS.findIndex((x) => x.id === ctx.params.id);
    if (i < 0) return areaFromBody(ctx.body ?? {});
    AREAS[i] = areaFromBody(ctx.body ?? {}, AREAS[i]);
    return AREAS[i];
  }),
  del('areas/:id', (ctx: Ctx) => {
    const i = AREAS.findIndex((x) => x.id === ctx.params.id);
    if (i >= 0) AREAS.splice(i, 1);
    return { ok: true };
  }),

  // ── 지도 검색 · 오픈업 ──
  get('geo/search', (ctx: Ctx) => geoSearch(ctx.query.get('q') ?? '')),
  get('geo/openub/history', () => OB_HIST),
  get('geo/openub', (ctx: Ctx) => {
    const q = (ctx.query.get('q') ?? '').trim() || '안성깍두기 안성본점';
    const id = newId('obj');
    const at = new Date().toISOString();
    const r = obResult(q, at);
    OB_JOBS.set(id, { q, at, variant: 'full', status: 'DONE', error: null });
    OB_HIST.unshift({ id, q, place: r.place, by: ME_HQ.name, at, status: 'DONE', ok: true, monthSales: r.monthSales, error: null });
    return { jobId: id, place: r.place, lat: r.lat, lng: r.lng };
  }),
  get('geo/openub/jobs/:id', (ctx: Ctx) => {
    const j = OB_JOBS.get(ctx.params.id) ?? { q: '안성깍두기 안성본점', at: new Date().toISOString(), variant: 'full' as const, status: 'DONE', error: null };
    if (j.status !== 'DONE') return { status: j.status, error: j.error, result: null };
    return { status: 'DONE', error: null, result: obResult(j.q, j.at, j.variant) };
  }),

  // ── 경쟁 · 배달 ──
  get('comp/near', () => ({ radius: 800, scans: [...SCANS.values()] })),
  post('comp/near/:id', (ctx: Ctx) => ({ jobId: `near~${ctx.params.id}~${Date.now().toString(36)}` })),
  get('comp/near/jobs/:jobId', (ctx: Ctx) => {
    const sid = ctx.params.jobId.split('~')[1] ?? 'st-01';
    const sc = scanFor(storeById(sid), new Date().toISOString());
    SCANS.set(sc.storeId, sc);
    return { status: 'DONE', error: null, result: sc };
  }),
  get('comp/dlv', () => dlvRows()),
  put('comp/dlv/:id', (ctx: Ctx) => {
    const cur = DLV_RATING.get(ctx.params.id) ?? { baemin: null, coupang: null, at: ymd() };
    const b = (ctx.body ?? {}) as Partial<DlvRating>;
    const next: DlvRating = { baemin: 'baemin' in b ? (b.baemin ?? null) : cur.baemin, coupang: 'coupang' in b ? (b.coupang ?? null) : cur.coupang, at: ymd() };
    DLV_RATING.set(ctx.params.id, next);
    return next;
  }),

  // ── AI 비서 대화 ──
  get('ai/chat', () => {
    settleChat();
    return CHAT;
  }),
  post('ai/chat', (ctx: Ctx) => {
    const text = String(ctx.body?.text ?? '').trim() || '오늘 브리핑 해줘';
    const it: ChatItem = { id: newId('chat'), text, status: 'RUNNING', answer: null, action: null, link: null, sources: [], createdAt: new Date().toISOString(), doneAt: null };
    CHAT.push(it);
    CHAT_FINAL.set(it.id, { at: Date.now() + THINK_MS, done: answerFor(text) });
    return it;
  }),
  post('ai/chat/:id/run', (ctx: Ctx) => runChat(ctx.params.id)),
  del('ai/chat/:id', (ctx: Ctx) => {
    const i = CHAT.findIndex((x) => x.id === ctx.params.id);
    if (i >= 0) CHAT.splice(i, 1);
    return { ok: true };
  }),

  // ── 깍두기 상담 ──
  get('ai/consult', () => {
    settleConsult();
    return CONSULT;
  }),
  post('ai/consult/files', (ctx: Ctx) => {
    const id = newId('cf');
    CONSULT_FILES.set(id, { id, name: String(ctx.body?.name ?? '첨부'), mime: String(ctx.body?.mime ?? 'application/octet-stream'), size: Number(ctx.body?.size ?? 0) });
    return { id, uploadUrl: '/api/_upload' };
  }),
  post('ai/consult', (ctx: Ctx) => {
    const ids: string[] = Array.isArray(ctx.body?.files) ? ctx.body.files : [];
    const it: ConsultItem = {
      id: newId('cs'),
      topic: String(ctx.body?.topic ?? '일반'),
      text: String(ctx.body?.text ?? ''),
      files: ids.map((id) => CONSULT_FILES.get(id) ?? { id, name: '첨부 파일', mime: 'application/pdf', size: 0 }),
      status: 'RUNNING',
      answer: null,
      sources: [],
      createdAt: new Date().toISOString(),
      doneAt: null,
    };
    CONSULT.push(it);
    CONSULT_FINAL.set(it.id, Date.now() + THINK_MS + (it.files.length ? 2000 : 0));
    return it;
  }),
  post('ai/consult/:id/retry', (ctx: Ctx) => {
    const it = CONSULT.find((x) => x.id === ctx.params.id);
    if (!it) return { ok: false };
    it.status = 'RUNNING';
    it.answer = null;
    it.doneAt = null;
    CONSULT_FINAL.set(it.id, Date.now() + THINK_MS);
    return it;
  }),
  del('ai/consult', (ctx: Ctx) => {
    const topic = ctx.query.get('topic');
    for (let i = CONSULT.length - 1; i >= 0; i--) if (!topic || CONSULT[i].topic === topic) CONSULT.splice(i, 1);
    return undefined;
  }),

  // ── 음성 ──
  post('ai/stt', (ctx: Ctx) => ({ text: ctx.body?.mode === 'wake' ? '깍두기야' : pick(String(Date.now()), CMDS) })),
  get('ai/voice-log/summary', (ctx: Ctx) => voiceSummary(daysQ(ctx))),
  get('ai/voice-log', (ctx: Ctx) => voiceLog(daysQ(ctx))),
  post('ai/voice-log', () => ({ ok: true })),

  // ── 사용량 ──
  get('ai/usage', (ctx: Ctx) => usage(daysQ(ctx))),

  // ── AI 본사 ──
  get('office/feed', () => officeFeed()),
  post('office/files', (ctx: Ctx) => {
    const id = newId('of-file');
    OFFICE_FILES.set(id, { name: String(ctx.body?.name ?? '파일'), mime: String(ctx.body?.mime ?? '') });
    return { id, uploadUrl: '/api/_upload' };
  }),
  post('office/orders', (ctx: Ctx) => {
    const text = String(ctx.body?.text ?? '').trim() || '첨부 자료 확인';
    const at = kstStamp(Date.now());
    OFFICE_ORDERS.push({
      id: newId('of-order'),
      title: text.split('\n')[0].slice(0, 60),
      team: String(ctx.body?.team ?? '') || 'AI·홈페이지팀',
      role: String(ctx.body?.role ?? '') || '깍두기 AI',
      status: 'queued',
      at,
      doneAt: '',
      okAt: '',
      decidedBy: '',
      by: `${ME_HQ.name} · 화면`,
      kind: 'order',
      note: '',
      result: 'AI 가 가져가길 기다리는 중',
      log: [{ at, type: 'start', text: '지시 접수', who: ME_HQ.name }],
    });
    return { ok: true };
  }),
  post('office/comments', (ctx: Ctx) => {
    const ref = String(ctx.body?.ref ?? '');
    if (ref) (OFFICE_COMMENTS[ref] ??= []).push({ at: kstStamp(Date.now()), by: ME_HQ.name, text: String(ctx.body?.text ?? '') || '(첨부파일)', files: [] });
    return { ok: true };
  }),

  // ── 파일 올리기 (게시물 사진 · 영상) ──
  post('files/upload', (ctx: Ctx) => {
    const name = String(ctx.body?.name ?? 'upload');
    const id = newId('file');
    return { id, uploadUrl: `/api/_upload?id=${id}`, url: img(id, name, 1080, 1080) };
  }),
];

/** 오피스 화면에서 승인 · 반려하면 feed 에도 반영되게 (approvals 담당 경로에서 부를 수 있게 내보냄) */
export const officeDecide = (id: string, decision: 'ok' | 'cancel') => OFFICE_DECIDED.set(id, decision);
