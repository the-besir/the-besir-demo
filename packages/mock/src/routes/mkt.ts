/**
 * 마케팅 화면(admin /mkt · /mkt/post · /mkt/reply · /mkt/links · /mkt/acct)의 가짜 API.
 * 네이버 리뷰 · 인스타 · 스레드 댓글 수신함, 요약 숫자, 리뷰 증가 추이, AI 리뷰 분석, 게시물, SNS 지표, 카카오 친구 수.
 * 수신함 · 게시물 · 설정은 모듈 안에서 고칠 수 있게 두어 답글 저장 · 승인 · 게시물 예약이 화면에 바로 반영된다.
 */
import { del, get, patch, post, put, type Ctx, type Route } from '../core';
import { STORES, OPEN_STORES, addDays, ago, img, iso, pick, rand, rint, shortName, ymd, type DemoStore, upImg } from '../base';

// ── 화면 타입 (admin/src/app/(console)/mkt/*.tsx 에서 그대로) ─────────────────
interface MktStoreRow {
  storeId: string;
  name: string;
  visitorReviews: number | null;
  blogReviews: number | null;
  rating: number | null;
  today: number | null;
  d7: number | null;
  new7: number;
  new30: number;
  pos: number;
  neg: number;
  todo: number;
  drafts: number;
  approved: number;
  posted: number;
  replyRate: number | null;
  latest: string | null;
  total: number;
  igUnanswered: number;
  series: { date: string; visitorReviews: number | null; blogReviews: number | null }[];
}
interface MktSettings {
  tone: string;
  autoPost: boolean;
  postTags?: string[];
  autoReply: boolean;
  snsAuto: Partial<Record<'ig' | 'th', string>>;
  nvAuto: Record<string, string>;
  reviewTarget: 5 | 4 | 1;
  commentTarget: 'all' | 'pos';
  samples: string[];
  signature: string;
  bannedWords: string[];
}
interface MktSummary {
  settings: MktSettings;
  lastSync: { at: string | null; status: string; error: string | null } | null;
  kpi: {
    new7: { nv: number; ig: number; th: number };
    todo: number;
    noDraft: number;
    drafts: number;
    waiting: number;
    queued: number;
    posted30: number;
    total30: number;
    pos30: number;
    neg30: number;
    hqUnanswered: number;
  };
  stores: MktStoreRow[];
}
type Ch = 'nv' | 'ig' | 'th';
type ReplyStatus = 'none' | 'drafting' | 'failed' | 'pending' | 'approved' | 'posted';
interface InboxItem {
  id: string;
  ch: Ch;
  storeId: string | null;
  author: string | null;
  rating: number | null;
  body: string;
  at: string | null;
  url: string | null;
  replyBody: string | null;
  replyStatus: ReplyStatus;
  repliedAt: string | null;
  sent: 'pos' | 'neg' | 'neu';
  pos: string[];
  neg: string[];
  needsHq: boolean;
  note: string | null;
  ai?: string | null;
  aiNote?: string | null;
}
interface ReviewAi {
  at: string;
  days: number;
  total: number;
  stats: { n: number; pos: number; neg: number; mix: number; neu: number; topics: Record<string, [number, number]> };
  summary: string;
  praise: string[];
  complaints: { text: string; n: number }[];
  actions: string[];
}
type Slot = 'post' | 'reel' | 'story' | 'th';
type PStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'SCHEDULED' | 'PUBLISHING' | 'DONE' | 'PARTIAL' | 'FAILED' | 'CANCELED';
type TChannel = 'ig' | 'reel' | 'story' | 'th';
interface PostTarget {
  id: string;
  handle: string;
  name: string;
  channel: TChannel;
  caption: string;
  status: string;
  url: string | null;
  error: string | null;
  publishedAt: string | null;
}
interface PostRow {
  id: string;
  title: string;
  body: string;
  tags: string | null;
  status: PStatus;
  scheduledAt: string | null;
  createdAt: string;
  media: { fileId: string; slot: Slot; sort: number; url: string | null; type: 'image' | 'video' }[];
  targets: PostTarget[];
}
interface Snap {
  date: string;
  followers?: number;
  following?: number;
  posts?: number;
  likes?: number;
  comments?: number;
  views?: number;
  reposts?: number;
  shares?: number;
  recentN?: number;
}
interface Recent {
  id: string;
  at: string;
  text: string;
  url: string | null;
  likes: number;
  comments: number;
  views?: number;
  reposts?: number;
  shares?: number;
}
interface SnsAcc {
  id: string;
  handle: string;
  name: string;
  storeIds: string[];
  snaps: Snap[];
  recent: Recent[];
}
interface SnsView {
  connected: boolean;
  status: { scope: string; status: string; message: string | null; checkedAt: string | null }[];
  accounts: SnsAcc[];
}
interface MetricRow {
  date: string;
  storeId: string | null;
  accountId: string | null;
  metrics: Record<string, number>;
}
interface SAcc {
  id: string;
  platform: string;
  handle: string;
  name: string;
  storeIds: string[];
}
interface IgPlace {
  id: string;
  name: string | null;
}
interface IgLoc {
  handle: string;
  setting: { place?: IgPlace | null; off?: boolean } | null;
  auto: IgPlace | null;
  hasToken: boolean;
}

// ── 공용 ──────────────────────────────────────────────
const HQ_HANDLE = 'ggagdugi.official';
/** 화면의 igHandle() 과 같은 규칙 (매장 links.insta 에서 아이디) */
const igHandle = (u?: string | null) => ((String(u || '').match(/instagram\.com\/([A-Za-z0-9._]+)/) || [])[1] || '').toLowerCase();
/** 리뷰가 쌓이는 매장 (영업 중 · 점검 중, 거래처 제외) */
const RV_STORES = OPEN_STORES;
const sn = (s: DemoStore) => shortName(s);
const daysAgoOf = (at: string | null) => (at ? (Date.now() - Date.parse(at)) / 86_400_000 : 9999);

// ── 리뷰 · 댓글 본문 ────────────────────────────────────
type Kind = 'pos' | 'mix' | 'neg' | 'neu';
interface Tpl {
  k: Kind;
  t: string;
  note?: string;
  hq?: boolean;
}
const NV: Tpl[] = [
  { k: 'pos', t: '쭈꾸미가 진짜 쫄깃하고 불향이 살아 있어요. 마지막에 볶음밥까지 싹 비웠습니다 👍' },
  { k: 'pos', t: '직원분들이 너무 친절하셔서 기분 좋게 먹고 왔어요. 매운맛 조절도 해 주셔서 아이랑 같이 먹기 좋았어요.' },
  { k: 'pos', t: '점심 정식 가성비 최고예요. 반찬도 깔끔하고 깍두기가 진짜 맛있어요.' },
  { k: 'pos', t: '쭈꾸미삼겹 처음 먹어봤는데 조합이 미쳤어요. 재방문 의사 100%입니다.' },
  { k: 'pos', t: '[사진 3장] 철판에 바로 볶아 주셔서 끝까지 따뜻하게 먹었어요. 치즈 추가 강추해요!' },
  { k: 'pos', t: '가족 외식으로 왔는데 매장이 넓고 깔끔해서 좋았어요. 계란찜도 폭신하고 맛있었어요.' },
  { k: 'pos', t: '매콤달콤 양념이 중독성 있어요. 우삼겹 추가해서 먹으니 양도 넉넉했어요.' },
  { k: 'pos', t: '회사 근처라 자주 오는데 올 때마다 맛이 한결같아요. 사장님도 늘 친절하세요.' },
  { k: 'pos', t: '[사진 2장] 볶음밥 바닥에 눌려서 누룽지처럼 긁어 먹는 게 최고예요. 다음엔 왕새우로 먹어볼게요.' },
  { k: 'pos', t: '웨이팅이 조금 있었는데 회전이 빨라서 금방 들어갔어요. 쭈꾸미 양 많고 맛있어요.' },
  { k: 'pos', t: '매운 거 잘 못 먹는데 순한맛으로 해 주셔서 맛있게 먹었습니다. 친절한 응대 감사해요.' },
  { k: 'pos', t: '주말 저녁에 친구들이랑 왔어요. 쭈꾸미낙지만두도 바삭하고 맛있네요!' },
  { k: 'pos', t: '[사진 4장] 사진보다 실물이 더 맛있어요. 불향 제대로고 쭈꾸미가 탱글탱글해요.' },
  { k: 'pos', t: '포장해 가서 집에서 볶아 먹었는데도 맛있어요. 포장도 깔끔하게 해 주셨어요.' },
  { k: 'pos', t: '깍두기가 시원하고 아삭해요. 리필도 친절하게 해 주셨어요. 또 올게요.' },
  { k: 'pos', t: '아이 생일이라 갔는데 직원분이 챙겨 주셔서 감동이었어요. 맛도 최고!' },
  { k: 'pos', t: '쭈꾸미새우 조합 좋아요. 새우가 커서 만족스러웠어요.' },
  { k: 'pos', t: '혼밥 하기에도 정식 메뉴가 있어서 좋아요. 깔끔하고 맛있어요.' },
  { k: 'pos', t: '[사진 1장] 부모님 모시고 갔는데 두 분 다 맛있다고 하셨어요. 재방문 확정입니다.' },
  { k: 'pos', t: '회식 장소로 딱이에요. 단체석도 넉넉하고 사장님이 서비스로 만두 주셨어요 감사합니다!' },
  { k: 'mix', t: '맛있었는데 주말이라 웨이팅이 40분 정도 있었어요. 그래도 기다린 보람은 있네요.', note: '대기 시간' },
  { k: 'mix', t: '쭈꾸미는 맛있어요. 다만 오늘은 양념이 조금 짰어요.', note: '간이 셈' },
  { k: 'mix', t: '음식은 만족인데 환기가 잘 안 돼서 옷에 냄새가 많이 뱄어요.', note: '환기 · 냄새' },
  { k: 'mix', t: '[사진 2장] 볶음밥은 최고였는데 쭈꾸미 양이 예전보다 조금 줄어든 느낌이에요.', note: '양' },
  { k: 'mix', t: '맛있게 먹었어요. 주차 공간이 좁아서 조금 불편했어요.', note: '주차' },
  { k: 'mix', t: '직원분들 친절하신데 바빠서 그런지 추가 주문이 늦게 나왔어요.', note: '추가 주문 지연' },
  { k: 'mix', t: '맛은 좋은데 가격이 조금 비싸진 것 같아요. 그래도 또 올 것 같아요.', note: '가격' },
  { k: 'neg', t: '주문하고 30분 넘게 기다렸는데 다른 테이블이 먼저 나왔어요. 직원 응대도 불친절했습니다.', note: '대기 · 응대' },
  { k: 'neg', t: '쭈꾸미가 덜 익어서 다시 볶아 달라고 했어요. 조리에 조금 더 신경 써 주셨으면 해요.', note: '덜 익음' },
  { k: 'neg', t: '양념이 너무 짜고 달아요. 예전 맛이 아니네요.', note: '간 · 맛 변화' },
  { k: 'neg', t: '배달 시켰는데 식어서 왔고 볶음밥용 밥이 빠져 있었어요.', note: '배달 누락' },
  { k: 'neg', t: '[사진 1장] 테이블이 끈적하고 바닥이 미끄러웠어요. 청결 관리 부탁드려요.', note: '청결' },
  { k: 'neg', t: '가격에 비해 쭈꾸미 양이 너무 적어요. 비싸다는 생각이 들었습니다.', note: '양 · 가격' },
  { k: 'neg', t: '예약했는데 자리가 준비가 안 돼 있어서 20분 기다렸어요.', note: '예약 누락' },
  { k: 'neu', t: '점심에 방문했어요.' },
  { k: 'neu', t: '두 번째 방문입니다.' },
  { k: 'neu', t: '회식으로 다녀왔어요.' },
  { k: 'neu', t: '포장 주문했어요.' },
  { k: 'neu', t: '평일 저녁 방문, 자리 여유 있었어요.' },
];
const IG: Tpl[] = [
  { k: 'pos', t: '여기 진짜 맛있어요 😍 지난주에 다녀왔어요' },
  { k: 'neu', t: '주차 가능한가요?', hq: true },
  { k: 'neu', t: '평일 브레이크타임 몇 시예요?', hq: true },
  { k: 'neu', t: '단체 예약 되나요? 12명이에요', hq: true },
  { k: 'pos', t: '와 볶음밥 비주얼 미쳤다 🔥' },
  { k: 'neu', t: '@minji.k 여기 가자 이번 주말에' },
  { k: 'neg', t: '지난주에 갔는데 웨이팅 너무 길었어요 ㅠ 예약은 안 되나요?', note: '대기 시간', hq: true },
  { k: 'neu', t: '배달도 되나요?', hq: true },
  { k: 'pos', t: '쭈꾸미 철판 최고 👍 또 갈게요' },
  { k: 'neu', t: '쭈꾸미삼겹 2인분 가격 얼마예요?', hq: true },
  { k: 'pos', t: '사진만 봐도 맛있어 보여요 🤤' },
  { k: 'neu', t: '아이들 먹을 순한맛도 있나요?', hq: true },
  { k: 'neg', t: '어제 포장했는데 양념이 좀 짰어요', note: '간이 셈' },
  { k: 'neu', t: '이벤트 당첨자 발표는 언제 해요?', hq: true },
  { k: 'pos', t: '사장님 친절하셔서 또 갈게요 ☺️' },
  { k: 'neu', t: '우리 동네에도 생겼으면 좋겠다' },
  { k: 'mix', t: '맛있는데 매장이 좀 좁아서 아쉬워요', note: '매장 크기' },
  { k: 'pos', t: '깍두기볶음밥 먹으러 가야겠다 🐙' },
];
const TH: Tpl[] = [
  { k: 'pos', t: '여기 쭈꾸미 진짜 맛있음. 볶음밥 필수' },
  { k: 'neu', t: '가맹 문의는 어디로 하면 되나요?', hq: true },
  { k: 'pos', t: '불향 미쳤다 오늘 저녁 확정' },
  { k: 'neu', t: '서울에는 매장 없나요?', hq: true },
  { k: 'neg', t: '최근에 간 지점은 응대가 좀 늦었어요', note: '응대 지연' },
  { k: 'pos', t: '안성 본점 가 봤는데 친절하고 깔끔했어요' },
  { k: 'neu', t: '이 쭈꾸미 밀키트로도 파나요?', hq: true },
  { k: 'mix', t: '맛있는데 너무 매워요 ㅋㅋ 순한맛 더 순하게 가능할까요', note: '매운맛' },
  { k: 'pos', t: '퇴근하고 한 판 하러 갑니다 🔥' },
  { k: 'neu', t: '리포스트 했어요' },
];
const POS_W = ['맛있', '친절', '깔끔', '쫄깃', '불향', '최고', '재방문', '강추', '만족', '넉넉', '탱글', '아삭', '감동', '가성비', '보람'];
const NEG_W = ['짰어요', '짜고', '웨이팅', '늦게', '늦었', '불친절', '덜 익', '식어서', '끈적', '적어요', '비싸', '냄새', '좁아서', '좁아', '기다렸', '빠져', '미끄러', '줄어든', '너무 매워'];
const words = (t: string, L: string[]) => L.filter((w) => t.includes(w));

const NV_NICK = ['쭈꾸미러버', '맛집탐방러', '동탄맘', '먹보하니', 'kim***', 'lee***', '여행하는곰', '점심헌터', 'pa***', '두아이맘', '퇴근길미식가', 'yoon***', '매운맛장인', '볶음밥요정', '주말외식러', 'choi***', '단골손님', '라온아빠', '하루한끼', 'jung***'];
const IG_NICK = ['jiyu_eats', 'mukbang.kim', 'dongtan_mom', 'foodie.seo', 'han_river_run', 'yummy.daily', 'hj_0712', 'cheon_an_life', 'ggul.jam', 'minji.k', 'suwon_foodmap', 'pyeongtaek.mom', 'daily_seojin', 'eat.with.me'];
const TH_NICK = ['seo.writes', 'jun.daily', 'foodlog_ara', 'k.minho', 'ttak_jo_a', 'noodle.boy', 'anseong.local'];

// ── 답글 문장 ──────────────────────────────────────────
function makeReply(x: { ch: Ch; storeId: string | null; author: string | null; ai?: string | null; aiNote?: string | null; needsHq: boolean; body: string }, v = 0) {
  const s = x.storeId ? STORES.find((y) => y.id === x.storeId) : null;
  const where = s ? `안성깍두기 ${sn(s)}` : '안성깍두기';
  const who = x.author && !/\*/.test(x.author) ? (x.author.endsWith('님') ? x.author : `${x.author}님`) : '고객님';
  if (x.ch !== 'nv') {
    if (x.needsHq)
      return pick(`${x.body}${v}q`, [
        `${who} 문의 감사합니다! 자세한 내용은 ${where} 매장으로 전화 주시면 바로 안내해 드릴게요 🙏`,
        `${who} 안녕하세요! 매장마다 조금씩 달라서 ${where} 매장에 전화 주시면 정확히 알려 드릴게요 😊`,
      ]);
    if (x.ai === 'neg' || x.ai === 'mix')
      return `${who} 불편을 드려 죄송해요. 말씀해 주신 ${x.aiNote ?? '부분'}은 꼭 고칠게요. 다음엔 더 맛있게 모실게요 🙏`;
    return pick(`${x.body}${v}r`, [`${who} 감사합니다! 맛있게 볶아 드릴게요 🐙`, `${who} 고맙습니다 😊 또 들러 주세요!`, `${who} 따뜻한 댓글 감사해요! 기다릴게요 🔥`]);
  }
  if (x.ai === 'neg')
    return `${who}, ${where}입니다. 불편을 드려 정말 죄송합니다. 말씀해 주신 ${x.aiNote ?? '부분'}은 직원들과 바로 공유해 고치겠습니다. 다시 찾아 주시면 더 나은 모습으로 모실게요.`;
  if (x.ai === 'mix')
    return `${who}, ${where}를 찾아 주셔서 감사합니다! 아쉬우셨던 ${x.aiNote ?? '부분'}은 꼭 신경 쓰겠습니다. 다음 방문 때는 더 만족스럽게 모실게요 🙏`;
  return pick(`${x.body}${v}p`, [
    `${who}, ${where}를 찾아 주셔서 감사합니다! 맛있게 드셨다니 저희도 기뻐요. 다음에도 불향 가득한 쭈꾸미로 보답할게요 🐙`,
    `${who} 소중한 리뷰 감사합니다 😊 마지막 볶음밥까지 맛있게 드셨다니 뿌듯하네요. 또 뵐게요!`,
    `${who}, 좋은 말씀 감사합니다! ${where} 직원들 모두 힘이 나요. 다음 방문도 기다리고 있을게요 🙏`,
  ]);
}

// ── 수신함 만들기 ──────────────────────────────────────
function status(seed: string, daysAgo: number): ReplyStatus {
  const r = rand(seed);
  if (daysAgo > 30) return r < 0.05 ? 'none' : 'posted';
  if (daysAgo > 10) return r < 0.15 ? 'none' : r < 0.22 ? 'drafting' : r < 0.27 ? 'approved' : r < 0.31 ? 'failed' : 'posted';
  return r < 0.34 ? 'none' : r < 0.5 ? 'drafting' : r < 0.6 ? 'pending' : r < 0.7 ? 'approved' : r < 0.75 ? 'failed' : 'posted';
}
function item(ch: Ch, id: string, storeId: string | null, tpl: Tpl, author: string, rating: number | null, at0: string, url: string, n: number): InboxItem {
  // 오늘 날짜인데 아직 안 온 시각이면 지금보다 조금 전으로
  const at = Date.parse(at0) > Date.now() ? ago(rint(id + 'now', 5, 180)) : at0;
  const daysAgo = daysAgoOf(at);
  const st = status(id + 'st', daysAgo);
  const sent: InboxItem['sent'] = tpl.k === 'pos' ? 'pos' : tpl.k === 'neg' ? 'neg' : tpl.k === 'mix' ? (rand(id + 'm') < 0.5 ? 'neg' : 'pos') : 'neu';
  // 가장 최근 몇 건은 AI 분류 전
  const ai = daysAgo < 0.3 && rand(id + 'ai') < 0.5 ? null : tpl.k;
  const x: InboxItem = {
    id,
    ch,
    storeId,
    author,
    rating,
    body: tpl.t,
    at,
    url,
    replyBody: null,
    replyStatus: st,
    repliedAt: null,
    sent,
    pos: words(tpl.t, POS_W),
    neg: words(tpl.t, NEG_W),
    needsHq: !!tpl.hq || (ch === 'nv' && tpl.k === 'neg' && rand(id + 'hq') < 0.4),
    note: null,
    ai,
    aiNote: ai && (tpl.k === 'neg' || tpl.k === 'mix') ? (tpl.note ?? null) : null,
  };
  if (st !== 'none') x.replyBody = makeReply(x, n);
  if (st === 'posted') x.repliedAt = new Date(Date.parse(at) + rint(id + 'rp', 2, 40) * 3_600_000).toISOString();
  if (st === 'failed')
    x.note = pick(id + 'nt', [
      '실패: 스마트플레이스 로그인이 풀려 답글을 달지 못했어요 (맥미니에서 다시 로그인)',
      '실패: 원문 댓글이 지워져 답글을 달 수 없어요',
      '실패: 인스타 토큰이 만료됐어요 · 계정 · 로그인에서 다시 연결해 주세요',
    ]);
  // 자동 등록 실패 뒤 '직접 등록함'으로 게시됨이 된 것 (다시 승인 요청 버튼)
  if (st === 'posted' && daysAgo < 30 && rand(id + 'rt') < 0.08) x.note = '실패 후 직접 등록함: 등록 시각에 스마트플레이스 응답이 없었어요';
  return x;
}

function buildInbox(): InboxItem[] {
  const L: InboxItem[] = [];
  // 네이버 리뷰: 매장마다 약 60건 (최근 30일 15건 + 나머지 1년)
  for (const s of RV_STORES) {
    const place = s.links.place ?? `https://m.place.naver.com/restaurant/${s.id}`;
    for (let i = 0; i < 60; i++) {
      const seed = `${s.id}nv${i}`;
      const d = i < 15 ? (i === 0 ? 0 : rint(seed + 'd', 0, 29)) : rint(seed + 'd', 30, 365);
      // 등록 전 날짜는 앞당긴다
      const opened = Math.max(1, Math.floor((Date.parse(ymd()) - Date.parse(s.contractStart)) / 86_400_000));
      const dd = Math.min(d, opened);
      // 칭찬이 많고, 부정 · 아쉬움은 섞여서
      const r = rand(seed + 'k');
      const pool = NV.filter((t) => t.k === (r < 0.6 ? 'pos' : r < 0.75 ? 'mix' : r < 0.87 ? 'neg' : 'neu'));
      const tpl = pick(seed + 't', pool);
      const rating = tpl.k === 'pos' ? 5 : tpl.k === 'mix' ? 4 : tpl.k === 'neg' ? rint(seed + 'r', 1, 3) : rint(seed + 'r', 4, 5);
      const at = iso(-dd, rint(seed + 'h', 11, 21), rint(seed + 'mi', 0, 59));
      L.push(item('nv', `nv-${s.id}-${i}`, s.id, tpl, pick(seed + 'a', NV_NICK), rating, at, `${place}/review/visitor?reviewId=${(rint(seed + 'u', 10_000_000, 99_999_999)).toString(16)}`, i));
    }
  }
  // 인스타 댓글: 본사 공식 + 매장 계정
  const igStores = RV_STORES.filter((s) => igHandle(s.links.insta));
  for (let i = 0; i < 80; i++) {
    const seed = `ig${i}`;
    const s = i % 4 === 0 ? null : igStores[i % igStores.length];
    const tpl = IG[i % IG.length];
    const d = i < 30 ? rint(seed + 'd', 0, 6) : rint(seed + 'd', 7, 120);
    const at = iso(-d, rint(seed + 'h', 9, 23), rint(seed + 'mi', 0, 59));
    const handle = s ? igHandle(s.links.insta) : HQ_HANDLE;
    L.push(item('ig', `ig-${i}`, s?.id ?? null, tpl, pick(seed + 'a', IG_NICK), null, at, `https://www.instagram.com/p/C${(rint(seed + 'u', 1e8, 9e8)).toString(36)}/?c=${handle}`, i));
  }
  // 스레드 댓글: 본사 공식 위주
  const thStores = RV_STORES.slice(0, 4);
  for (let i = 0; i < 40; i++) {
    const seed = `th${i}`;
    const s = i % 3 === 0 ? thStores[i % thStores.length] : null;
    const tpl = TH[i % TH.length];
    const d = i < 14 ? rint(seed + 'd', 0, 6) : rint(seed + 'd', 7, 90);
    const at = iso(-d, rint(seed + 'h', 8, 23), rint(seed + 'mi', 0, 59));
    L.push(item('th', `th-${i}`, s?.id ?? null, tpl, pick(seed + 'a', TH_NICK), null, at, `https://www.threads.com/@${HQ_HANDLE}/post/D${(rint(seed + 'u', 1e8, 9e8)).toString(36)}`, i));
  }
  return L.sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''));
}
let INBOX: InboxItem[] | null = null;
const inbox = () => (INBOX ??= buildInbox());

const F: Record<string, ReplyStatus[]> = {
  todo: ['none', 'drafting', 'failed'],
  ok: ['pending', 'approved'],
  done: ['posted'],
};
function listInbox(ctx: Ctx) {
  const ch = ctx.query.get('ch') || 'all';
  const f = ctx.query.get('f') || 'all';
  const storeId = ctx.query.get('storeId') || ctx.query.get('store') || '';
  const limit = Number(ctx.query.get('limit') || 200);
  return inbox()
    .filter((x) => (ch === 'all' ? true : x.ch === ch))
    .filter((x) => (F[f] ? F[f].includes(x.replyStatus) : true))
    .filter((x) => (storeId ? x.storeId === storeId : true))
    .slice(0, limit > 0 ? limit : 200);
}
const findItem = (id: string) => inbox().find((x) => x.id === id);

// ── 설정 · 요약 ────────────────────────────────────────
const SETTINGS: MktSettings = {
  tone: '따뜻하고 짧게, 매장 이름을 넣어서 · 이모지는 한 개까지',
  autoPost: true,
  autoReply: true,
  snsAuto: { ig: new Date().toISOString() },
  nvAuto: Object.fromEntries(OPEN_STORES.slice(0, 3).map((s) => [s.id, new Date().toISOString()])),
  reviewTarget: 4,
  commentTarget: 'all',
  samples: [],
  signature: '',
  bannedWords: [],
};
/** 매장마다 네이버 자동 답글을 달 수 있는지 (두 곳은 연결 안 된 모습을 보여 준다) */
const nvStores = () =>
  RV_STORES.map((s, i) => ({
    storeId: s.id,
    place: i !== 5,
    account: i % 3 ? 'hq' : 'store',
    login: i !== 4,
    ok: i !== 4 && i !== 5,
    why: i === 4 ? '로그인이 풀렸어요' : i === 5 ? '플레이스 주소가 없어요' : null,
  }));

/** 매장 지표 (방문자 · 블로그 리뷰 수, 별점) */
function storeMetric(s: DemoStore) {
  const ageDays = Math.max(60, Math.floor((Date.parse(ymd()) - Date.parse(s.contractStart)) / 86_400_000));
  const perDay = (s.avgDaily / 1_000_000) * 0.55; // 하루 방문자 리뷰 수
  const visitor = Math.round(ageDays * perDay * (0.8 + rand(s.id + 'vr') * 0.3));
  const blog = Math.round(visitor * (0.18 + rand(s.id + 'bl') * 0.12));
  return { visitor, blog, perDay, rating: s.id === 'st-12' ? null : Math.round((4.35 + rand(s.id + 'rt') * 0.5) * 100) / 100 };
}
/** 지표 날짜: 최근 14일 + 주간 12주 + 월말 12개월 (화면의 snsDates 와 같은 날) */
function seriesDates() {
  const td = ymd();
  const set = new Set<string>();
  for (let i = 0; i < 14; i++) set.add(addDays(td, -i));
  for (let i = 0; i < 12; i++) set.add(addDays(td, -7 * i));
  const [y, m] = td.split('-').map(Number);
  for (let i = 1; i < 12; i++) {
    const t = y * 12 + (m - 1) - i;
    const yy = Math.floor(t / 12);
    const mm = (t % 12) + 1;
    set.add(`${yy}-${String(mm).padStart(2, '0')}-${String(new Date(Date.UTC(yy, mm, 0)).getUTCDate()).padStart(2, '0')}`);
  }
  return [...set].sort();
}
function storeRow(s: DemoStore): MktStoreRow {
  const m = storeMetric(s);
  const td = ymd();
  const nv = inbox().filter((x) => x.ch === 'nv' && x.storeId === s.id);
  const in30 = nv.filter((x) => daysAgoOf(x.at) <= 30);
  const in7 = nv.filter((x) => daysAgoOf(x.at) <= 7);
  const sns = inbox().filter((x) => x.ch !== 'nv' && x.storeId === s.id);
  const posted30 = in30.filter((x) => x.replyStatus === 'posted').length;
  const series = seriesDates().map((d) => {
    const back = (Date.parse(td) - Date.parse(d)) / 86_400_000;
    const v = Math.max(0, Math.round(m.visitor - back * m.perDay - rand(s.id + d) * 2));
    return { date: d, visitorReviews: v, blogReviews: Math.round(v * (m.blog / Math.max(1, m.visitor))) };
  });
  const last = series[series.length - 1];
  const prev = series.find((x) => x.date === addDays(td, -1));
  const prev7 = series.find((x) => x.date === addDays(td, -7));
  return {
    storeId: s.id,
    name: s.name,
    visitorReviews: last.visitorReviews,
    blogReviews: last.blogReviews,
    rating: m.rating,
    today: prev ? (last.visitorReviews ?? 0) - (prev.visitorReviews ?? 0) : 0,
    d7: prev7 ? (last.visitorReviews ?? 0) - (prev7.visitorReviews ?? 0) : 0,
    new7: in7.length,
    new30: in30.length,
    pos: in30.filter((x) => x.sent === 'pos').length,
    neg: in30.filter((x) => x.sent === 'neg').length,
    todo: nv.filter((x) => F.todo.includes(x.replyStatus)).length,
    drafts: nv.filter((x) => x.replyStatus === 'drafting').length,
    approved: nv.filter((x) => x.replyStatus === 'approved' || x.replyStatus === 'pending').length,
    posted: posted30,
    replyRate: in30.length ? Math.round((posted30 / in30.length) * 100) : null,
    latest: nv[0]?.at ? nv[0].at.slice(0, 10) : null,
    total: nv.length,
    igUnanswered: sns.filter((x) => x.replyStatus !== 'posted').length,
    series,
  };
}
function summary(): MktSummary {
  const L = inbox();
  const d7 = L.filter((x) => daysAgoOf(x.at) <= 7);
  const nv30 = L.filter((x) => x.ch === 'nv' && daysAgoOf(x.at) <= 30);
  return {
    settings: { ...SETTINGS },
    lastSync: { at: ago(14), status: 'DONE', error: null },
    kpi: {
      new7: { nv: d7.filter((x) => x.ch === 'nv').length, ig: d7.filter((x) => x.ch === 'ig').length, th: d7.filter((x) => x.ch === 'th').length },
      todo: L.filter((x) => F.todo.includes(x.replyStatus)).length,
      noDraft: L.filter((x) => x.replyStatus === 'none').length,
      drafts: L.filter((x) => x.replyStatus === 'drafting').length,
      waiting: L.filter((x) => x.replyStatus === 'pending').length,
      queued: L.filter((x) => x.replyStatus === 'approved').length,
      posted30: nv30.filter((x) => x.replyStatus === 'posted').length,
      total30: nv30.length,
      pos30: nv30.filter((x) => x.sent === 'pos').length,
      neg30: nv30.filter((x) => x.sent === 'neg').length,
      hqUnanswered: L.filter((x) => x.ch !== 'nv' && !x.storeId && x.replyStatus !== 'posted').length,
    },
    stores: RV_STORES.map(storeRow),
  };
}

// ── 새 리뷰 증가 추이 ──────────────────────────────────
type Growth = Record<string, Record<string, { text: number; short: number }>>;
function growth(unit: string): { byStore: Growth } {
  const td = ymd();
  const keys: [string, string, string][] = []; // [키, 기간 시작, 기간 끝]
  if (unit === 'month') {
    const [y, m] = td.split('-').map(Number);
    for (let i = 0; i < 24; i++) {
      const t = y * 12 + (m - 1) - i;
      const yy = Math.floor(t / 12);
      const mm = (t % 12) + 1;
      const k = `${yy}-${String(mm).padStart(2, '0')}`;
      keys.push([k, `${k}-01`, `${k}-${String(new Date(Date.UTC(yy, mm, 0)).getUTCDate()).padStart(2, '0')}`]);
    }
  } else if (unit === 'year') {
    const y = Number(td.slice(0, 4));
    for (let i = 0; i < 8; i++) keys.push([String(y - i), `${y - i}-01-01`, `${y - i}-12-31`]);
  } else {
    const wd = (new Date(`${td}T12:00:00Z`).getUTCDay() + 6) % 7;
    const mon = addDays(td, -wd);
    for (let i = 0; i < 20; i++) {
      const k = addDays(mon, -7 * i);
      keys.push([k, k, addDays(k, 6)]);
    }
  }
  const byStore: Growth = {};
  for (const s of RV_STORES) {
    const m = storeMetric(s);
    const g: Record<string, { text: number; short: number }> = {};
    for (const [k, from, to] of keys) {
      const a = from < s.contractStart ? s.contractStart : from;
      const b = to > td ? td : to;
      const days = (Date.parse(b) - Date.parse(a)) / 86_400_000 + 1;
      if (days <= 0) continue;
      const n = m.perDay * days * (0.75 + rand(s.id + k) * 0.5);
      const text = Math.round(n * 0.58);
      const short = Math.round(n * 0.42);
      if (text + short > 0) g[k] = { text, short };
    }
    byStore[s.id] = g;
  }
  return { byStore };
}

// ── AI 리뷰 분석 ──────────────────────────────────────
let ANALYZED_AT = ago(60 * 7 + 25);
function reviewAnalysis(storeId: string): { data: ReviewAi; running: boolean } {
  const s = storeId ? STORES.find((x) => x.id === storeId) : null;
  const L = inbox().filter((x) => x.ch === 'nv' && daysAgoOf(x.at) <= 30 && (!storeId || x.storeId === storeId));
  const by = (k: string) => L.filter((x) => x.ai === k).length;
  const notes = new Map<string, number>();
  for (const x of L) if (x.aiNote) notes.set(x.aiNote, (notes.get(x.aiNote) ?? 0) + 1);
  const complaints = [...notes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([text, n]) => ({
    text: ({
      '대기 시간': '주말 저녁 웨이팅이 길다 (30~40분)',
      '간이 셈': '양념이 짜다는 말이 가끔 있음',
      '환기 · 냄새': '환기가 약해 옷에 냄새가 밴다',
      양: '쭈꾸미 양이 줄었다는 느낌',
      주차: '주차 공간이 좁다',
      '추가 주문 지연': '바쁜 시간 추가 주문이 늦게 나옴',
      가격: '가격이 올랐다는 체감',
      '대기 · 응대': '주문 순서가 꼬이고 응대가 무뚝뚝했다',
      '덜 익음': '쭈꾸미가 덜 익어 다시 볶음',
      '간 · 맛 변화': '예전보다 맛이 달고 짜졌다',
      '배달 누락': '배달 음식이 식고 볶음밥 밥이 빠짐',
      청결: '테이블 · 바닥 청결',
      '양 · 가격': '가격 대비 양이 적다',
      '예약 누락': '예약석 준비가 안 됨',
    } as Record<string, string>)[text] ?? text,
    n,
  }));
  const n = L.length;
  const pos = by('pos');
  const name = s ? sn(s) : '전체 매장';
  return {
    data: {
      at: ANALYZED_AT,
      days: 30,
      total: n,
      stats: {
        n,
        pos,
        neg: by('neg'),
        mix: by('mix'),
        neu: by('neu'),
        topics: {
          맛: [Math.round(n * 0.62), Math.round(n * 0.05)],
          볶음밥: [Math.round(n * 0.31), 0],
          친절: [Math.round(n * 0.28), Math.round(n * 0.04)],
          불향: [Math.round(n * 0.18), 0],
          양: [Math.round(n * 0.16), Math.round(n * 0.08)],
          대기: [Math.round(n * 0.14), Math.round(n * 0.1)],
          청결: [Math.round(n * 0.12), Math.round(n * 0.04)],
          가격: [Math.round(n * 0.09), Math.round(n * 0.06)],
          매운맛: [Math.round(n * 0.08), Math.round(n * 0.02)],
          주차: [Math.round(n * 0.05), Math.round(n * 0.04)],
          배달: [Math.round(n * 0.04), Math.round(n * 0.03)],
        },
      },
      summary: `${name} 최근 30일 리뷰 ${n}건 중 ${n ? Math.round((pos / n) * 100) : 0}%가 긍정이에요. 쫄깃한 쭈꾸미와 불향, 마무리 깍두기볶음밥 칭찬이 가장 많고 직원 친절 언급도 꾸준해요. 아쉬운 점은 주말 저녁 웨이팅과 간(짠맛)이 반복해서 나왔고, 배달 · 청결 불만은 드물지만 별점을 크게 깎았어요.`,
      praise: ['쭈꾸미가 쫄깃하고 불향이 살아 있다', '마무리 깍두기볶음밥 만족도가 매우 높음', '직원 · 사장님이 친절하다', '점심 정식 가성비가 좋다', '아이 동반 시 순한맛 조절을 잘해 준다'],
      complaints,
      actions: ['주말 17~19시 웨이팅 안내 문자(카카오) 도입 검토', '양념 계량 컵 다시 안내 · 주간 맛 점검표 작성', '배달 포장 체크리스트에 볶음밥용 밥 항목 추가', '부정 리뷰 24시간 안에 답글 달기'],
    },
    running: false,
  };
}

// ── 게시물 ────────────────────────────────────────────
const POST_STORES = RV_STORES.filter((s) => igHandle(s.links.insta));
const handleOf = (s: DemoStore) => igHandle(s.links.insta) || HQ_HANDLE;
function caption(s: DemoStore | null, i: number) {
  const area = s ? s.profile.sigungu.replace(/\s.*$/, '').replace(/[시군구]$/, '') : '안성';
  const hook = pick(`cap${i}${s?.id}`, [`${area} 오늘 점심 뭐 먹을지 고민이면 쭈꾸미 어때요 🐙`, `${area} 퇴근길에 매콤한 거 당기는 날 있잖아요`, `오늘 같은 날은 철판 쭈꾸미죠, ${area}`, `날 쌀쌀해지니까 ${area}에서 매콤한 쭈꾸미 생각나요`]);
  return `${hook}\n철판에서 지글지글 볶다가 불향 올라올 때 한 입, 마지막엔 깍두기볶음밥까지 꼭이에요.\n\n📍 ${s ? s.name : '안성깍두기 본점'}\n⏰ ${s?.hours ?? '11:00 - 22:00'}\n\n#${area}맛집 #${area}쭈꾸미맛집 #안성깍두기 #쭈꾸미`;
}
const TARGET_ERR: Record<string, string> = {
  failed: '로그인 필요: 인스타 토큰이 만료됐어요',
  canceled: '예약 취소',
};
function targets(pid: string, stores: (DemoStore | null)[], chs: TChannel[], st: (k: string) => string, at: string | null): PostTarget[] {
  const out: PostTarget[] = [];
  stores.forEach((s, si) =>
    chs.forEach((ch) => {
      const k = `${pid}-${si}-${ch}`;
      const status = st(k);
      const handle = s ? handleOf(s) : HQ_HANDLE;
      out.push({
        id: k,
        handle,
        name: s ? s.name : '본사 공식',
        channel: ch,
        caption: ch === 'story' ? '' : ch === 'th' ? caption(s, si).split('\n').slice(0, 2).join('\n') : caption(s, si),
        status,
        url: status === 'posted' ? (ch === 'th' ? `https://www.threads.com/@${handle}/post/D${k.replace(/\W/g, '')}` : `https://www.instagram.com/${ch === 'reel' ? 'reel' : 'p'}/C${k.replace(/\W/g, '')}/`) : null,
        error: status === 'failed' ? (ch === 'th' ? '스레드 토큰이 없어요 · 계정 · 로그인에서 넣어 주세요' : TARGET_ERR.failed) : status === 'canceled' ? TARGET_ERR.canceled : status === 'skipped' ? '같은 계정에 이미 올라감' : null,
        publishedAt: status === 'posted' ? at : null,
      });
    }),
  );
  return out;
}
function media(pid: string, label: string, slots: [Slot, number, 'image' | 'video'][]) {
  return slots.flatMap(([slot, n, type]) =>
    Array.from({ length: n }, (_, sort) => ({
      fileId: `f-${pid}-${slot}-${sort}`,
      slot,
      sort,
      url: img(`${pid}-${slot}-${sort}`, `${label} ${sort + 1}`, slot === 'reel' || slot === 'story' ? 720 : 1080, slot === 'reel' || slot === 'story' ? 1280 : 1350),
      type,
    })),
  );
}
function buildPosts(): PostRow[] {
  const S = POST_STORES;
  const pickS = (from: number, n: number) => [null, ...S.slice(from, from + n)];
  const def: { title: string; status: PStatus; sched: number | null; hh: number; stores: (DemoStore | null)[]; chs: TChannel[]; md: [Slot, number, 'image' | 'video'][]; st: (k: string) => string }[] = [
    { title: '12월 신메뉴 쭈꾸미왕새우 출시', status: 'SCHEDULED', sched: 1, hh: 10, stores: pickS(0, 8), chs: ['ig', 'th'], md: [['post', 5, 'image']], st: () => 'pending' },
    { title: '연말 단체 예약 안내', status: 'PENDING_APPROVAL', sched: 2, hh: 16, stores: pickS(2, 5), chs: ['ig', 'story'], md: [['post', 3, 'image'], ['story', 1, 'image']], st: () => 'pending' },
    { title: '주말 볶음밥 릴스', status: 'PUBLISHING', sched: 0, hh: 10, stores: pickS(0, 6), chs: ['reel'], md: [['reel', 1, 'video']], st: (k) => (rand(k) < 0.5 ? 'posted' : rand(k + 'x') < 0.5 ? 'publishing' : 'pending') },
    { title: '쭈꾸미삼겹 맛있게 먹는 법', status: 'DONE', sched: -2, hh: 10, stores: pickS(0, 10), chs: ['ig', 'th'], md: [['post', 4, 'image']], st: (k) => (k.endsWith('-0-th') ? 'skipped' : 'posted') },
    { title: '수능 끝! 수험생 할인 이벤트', status: 'PARTIAL', sched: -5, hh: 16, stores: pickS(3, 8), chs: ['ig', 'th'], md: [['post', 2, 'image'], ['th', 2, 'image']], st: (k) => (rand(k) < 0.25 ? 'failed' : 'posted') },
    { title: '점심 정식 리뉴얼 스토리', status: 'FAILED', sched: -3, hh: 10, stores: pickS(5, 3), chs: ['story'], md: [['story', 1, 'image']], st: () => 'failed' },
    { title: '크리스마스 이벤트 (초안)', status: 'DRAFT', sched: 6, hh: 10, stores: pickS(0, 4), chs: ['ig', 'reel', 'th'], md: [['post', 6, 'image'], ['reel', 1, 'video']], st: () => 'pending' },
    { title: '11월 깍두기 리필 이벤트', status: 'CANCELED', sched: -8, hh: 16, stores: pickS(1, 4), chs: ['ig'], md: [['post', 3, 'image']], st: () => 'canceled' },
    { title: '안성본점 오픈 7주년 감사 인사', status: 'DONE', sched: -12, hh: 10, stores: [null], chs: ['ig', 'reel', 'th'], md: [['post', 8, 'image'], ['reel', 1, 'video']], st: () => 'posted' },
    { title: '김장철 깍두기 담그는 날', status: 'DONE', sched: -19, hh: 16, stores: pickS(0, 12), chs: ['ig', 'story'], md: [['post', 4, 'image'], ['story', 1, 'video']], st: () => 'posted' },
  ];
  return def.map((d, i) => {
    const id = `post-${String(i + 1).padStart(2, '0')}`;
    const at = d.sched == null ? null : iso(d.sched, d.hh, d.hh === 10 ? 30 : 50);
    return {
      id,
      title: d.title,
      body: caption(null, i).split('\n\n#')[0],
      tags: '#{지역}맛집 #{지역}쭈꾸미맛집 #{동네}맛집 #안성깍두기 #쭈꾸미',
      status: d.status,
      scheduledAt: at,
      createdAt: iso(Math.min(0, (d.sched ?? 0) - 2), 14, 20),
      media: media(id, d.title.slice(0, 10), d.md),
      targets: targets(id, d.stores, d.chs, d.st, at),
    };
  });
}
let POSTS: PostRow[] | null = null;
const posts = () => (POSTS ??= buildPosts());
function postFromBody(id: string, b: Record<string, unknown>, prev?: PostRow): PostRow {
  const md = (Array.isArray(b.media) ? b.media : []) as { fileId: string; slot: Slot; sort: number }[];
  const tg = (Array.isArray(b.targets) ? b.targets : []) as { handle: string; name: string; channel: TChannel; caption: string }[];
  return {
    id,
    title: String(b.title ?? prev?.title ?? '새 게시물'),
    body: String(b.body ?? prev?.body ?? ''),
    tags: (b.tags as string) ?? prev?.tags ?? null,
    status: prev?.status ?? 'DRAFT',
    scheduledAt: (b.scheduledAt as string) ?? prev?.scheduledAt ?? null,
    createdAt: prev?.createdAt ?? new Date().toISOString(),
    media: md.length
      ? md.map((m) => ({ fileId: m.fileId, slot: m.slot, sort: m.sort, url: upImg(m.fileId) ?? img(m.fileId || `${id}-${m.slot}-${m.sort}`, '올린 사진', 1080, 1350), type: m.slot === 'reel' || upImg(m.fileId)?.startsWith('blob:') ? 'video' : 'image' }))
      : (prev?.media ?? []),
    targets: tg.length
      ? tg.map((t, i) => ({ id: `${id}-t${i}`, handle: t.handle, name: t.name, channel: t.channel, caption: t.caption, status: 'pending', url: null, error: null, publishedAt: null }))
      : (prev?.targets ?? []),
  };
}
function publishAll(p: PostRow, only?: (t: PostTarget) => boolean) {
  const now = new Date().toISOString();
  p.targets = p.targets.map((t) =>
    only && !only(t)
      ? t
      : {
          ...t,
          status: 'posted',
          error: null,
          publishedAt: now,
          url: t.channel === 'th' ? `https://www.threads.com/@${t.handle}/post/D${t.id.replace(/\W/g, '')}` : `https://www.instagram.com/p/C${t.id.replace(/\W/g, '')}/`,
        },
  );
  p.status = 'DONE';
}

// ── AI 캡션 ──────────────────────────────────────────
/** AI 초안 (공통 글 1개). 누를 때마다 다른 글 */
let DRAFT_N = 0;
function draft(hint: string) {
  const what = hint.split('\n')[0].trim().slice(0, 30) || '철판 쭈꾸미';
  const L = [
    `{지역}에서 오늘 뭐 먹을지 고민이면 여기예요 🐙\n${what}, 철판에서 불향 가득 볶아 드려요.\n마지막은 깍두기볶음밥까지 꼭이에요.`,
    `{동네} 퇴근길에 가볍게 들러 보세요 🔥\n${what} 준비했어요. 한 판이면 하루 피로가 풀려요.`,
    `이번 주 {매장} 소식이에요 ☺️\n${what}, 오늘도 넉넉하게 담아 드릴게요.`,
  ];
  return { title: what, body: `${L[DRAFT_N++ % L.length]}\n\n📍 {매장}\n⏰ {영업시간}`, photos: 0 };
}
function captions(b: { targets?: { key: string; vars?: Record<string, string> }[] }) {
  const out: Record<string, string> = {};
  (b.targets ?? []).forEach((t, i) => {
    const v = t.vars ?? {};
    const area = v['지역'] || '안성';
    const town = v['동네'] || area;
    out[t.key] = pick(`ai${t.key}${i}`, [
      `${area}에서 쭈꾸미 생각나는 날엔 여기예요 🐙\n철판 위에서 바로 볶아 불향이 살아 있고, 남은 양념에 깍두기볶음밥 비비면 오늘 하루 끝.\n${town} 근처라면 퇴근길에 한 판 어때요?\n\n📍 {매장}\n⏰ {영업시간}`,
      `${town} 맘님들 오늘 저녁은 쉬어 가세요 ☺️\n아이들은 순한맛 쭈꾸미와 계란찜, 어른들은 매콤한 쭈꾸미삼겹으로.\n마무리 볶음밥은 꼭 드셔 보세요.\n\n📍 {매장}\n⏰ {영업시간}`,
      `날 추워지니까 ${area}에서 뜨끈한 철판 쭈꾸미 한 판 🔥\n쫄깃한 쭈꾸미에 우삼겹 올리면 양도 넉넉해요.\n${town}에서 가볍게 들르기 좋아요.\n\n📍 {매장}\n⏰ {영업시간}`,
    ]);
  });
  return out;
}

// ── SNS (인스타 · 스레드) ──────────────────────────────
const IG_POSTS = [
  '12월 신메뉴 쭈꾸미왕새우 나왔어요 🦐 큼직한 새우가 통째로!',
  '볶음밥은 바닥까지 긁어야 제맛 🍳',
  '오늘도 철판 위에서 불향 가득 🔥',
  '연말 단체 예약 받아요 · 최대 30명',
  '깍두기 담그는 날, 올해도 직접 담가요',
  '쭈꾸미삼겹 맛있게 먹는 순서 1 · 2 · 3',
  '수험생 여러분 고생 많았어요! 수험표 보여 주시면 음료 서비스',
  '점심 정식 리뉴얼 · 반찬 2가지 추가',
  '비 오는 날엔 매콤한 쭈꾸미 ☔',
  '치즈 추가는 사랑입니다 🧀',
  '이번 주 리뷰 이벤트 당첨자 발표 🎉',
  '안성 본점 오픈 7주년 감사합니다 🙏',
  '주말 웨이팅 팁: 5시 전 방문 추천',
  '쭈꾸미낙지만두 바삭바삭 🥟',
];
function snsAccounts(platform: 'instagram' | 'threads'): SnsAcc[] {
  const td = ymd();
  const isTh = platform === 'threads';
  const list: { id: string; handle: string; name: string; storeIds: string[]; base: number }[] = [];
  list.push({ id: `${platform}-hq`, handle: HQ_HANDLE, name: '본사 공식', storeIds: [], base: isTh ? 3_800 : 12_400 });
  const stores = isTh ? RV_STORES.slice(0, 4) : RV_STORES;
  for (const s of stores) {
    const h = isTh ? `ak_${s.code.toLowerCase()}` : igHandle(s.links.insta);
    if (!h || list.some((x) => x.handle === h)) continue;
    list.push({ id: `${platform}-${s.id}`, handle: h, name: s.name, storeIds: [s.id], base: Math.round((isTh ? 0.25 : 1) * (600 + (s.avgDaily / 1_000_000) * 650 * (0.7 + rand(s.id + platform) * 0.6))) });
  }
  return list.map((a) => {
    const snaps: Snap[] = [];
    const days = 400;
    for (let i = days; i >= 0; i--) {
      const d = addDays(td, -i);
      const grow = 1 - (i / days) * 0.35; // 400일 동안 35% 성장
      const f = Math.round(a.base * grow + Math.sin(i / 9 + a.base) * a.base * 0.004);
      const posts = Math.round((isTh ? 90 : 420) * (a.base / 12_400) * grow + 40 - i / 12);
      const likes = Math.round(f * (isTh ? 0.09 : 0.11) * (0.85 + rand(a.id + d) * 0.3));
      snaps.push({
        date: d,
        followers: f,
        following: Math.round(180 + a.base * 0.02 + (days - i) / 20),
        posts: Math.max(12, posts),
        likes,
        comments: Math.round(likes * (0.06 + rand(a.id + d + 'c') * 0.04)),
        recentN: 12,
        ...(isTh
          ? { views: Math.round(likes * (11 + rand(a.id + d + 'v') * 6)), reposts: Math.round(likes * 0.05), shares: Math.round(likes * 0.03) }
          : {}),
      });
    }
    const recent: Recent[] = Array.from({ length: 12 }, (_, i) => {
      const seed = `${a.id}r${i}`;
      const likes = Math.round((a.base * (isTh ? 0.008 : 0.01)) * (0.5 + rand(seed) * 1.2));
      return {
        id: seed,
        at: iso(-(i * 3 + rint(seed + 'd', 0, 2)), rint(seed + 'h', 10, 19), 30),
        text: i === 7 && !isTh ? '' : IG_POSTS[(i + a.handle.length) % IG_POSTS.length],
        url: isTh ? `https://www.threads.com/@${a.handle}/post/D${seed.replace(/\W/g, '')}` : `https://www.instagram.com/p/C${seed.replace(/\W/g, '')}/`,
        likes,
        comments: Math.round(likes * (0.04 + rand(seed + 'c') * 0.08)),
        ...(isTh ? { views: likes * rint(seed + 'v', 9, 18), reposts: rint(seed + 'rp', 0, 12), shares: rint(seed + 'sh', 0, 8) } : {}),
      };
    });
    return { id: a.id, handle: a.handle, name: a.name, storeIds: a.storeIds, snaps, recent };
  });
}
function snsView(platform: string): SnsView {
  const p = platform === 'threads' ? 'threads' : 'instagram';
  const accounts = snsAccounts(p);
  return {
    connected: true,
    status: accounts.map((a, i) => ({
      scope: a.storeIds[0] ?? 'hq',
      status: p === 'threads' && i === accounts.length - 1 ? 'expired' : 'connected',
      message: p === 'threads' && i === accounts.length - 1 ? `@${a.handle} 토큰이 만료됐어요 · 다시 넣어 주세요` : null,
      checkedAt: ago(20 + i * 3),
    })),
    accounts,
  };
}

// ── 계정 (본사 카카오 채널 · SNS 계정) ─────────────────
let ACCOUNTS: SAcc[] | null = null;
const accounts = () =>
  (ACCOUNTS ??= [
    { id: 'acc-kakao-hq', platform: 'kakao_channel', handle: '_AkHqCh', name: '본사 카카오톡 채널', storeIds: [] },
    { id: 'acc-ig-hq', platform: 'instagram', handle: HQ_HANDLE, name: '본사 공식 인스타', storeIds: [] },
    { id: 'acc-th-hq', platform: 'threads', handle: HQ_HANDLE, name: '본사 공식 스레드', storeIds: [] },
    ...RV_STORES.map((s) => ({ id: `acc-ig-${s.id}`, platform: 'instagram', handle: igHandle(s.links.insta) || `ak_${s.code.toLowerCase()}`, name: `${s.name} 인스타`, storeIds: [s.id] })),
    ...RV_STORES.map((s) => ({ id: `acc-kakao-${s.id}`, platform: 'kakao_channel', handle: `_Ak${s.code}`, name: `${s.name} 카카오톡 채널`, storeIds: [s.id] })),
  ]);

/** 카카오톡 채널 친구 수 (본사 + 매장) */
function metrics(ctx: Ctx): MetricRow[] {
  const to = ctx.query.get('to') || ymd();
  const from = ctx.query.get('from') || addDays(to, -400);
  const out: MetricRow[] = [];
  const chans: { storeId: string | null; accountId: string | null; base: number; start: string }[] = [
    { storeId: null, accountId: 'acc-kakao-hq', base: 8_600, start: '2019-01-01' },
    ...RV_STORES.map((s, i) => ({
      storeId: s.id,
      accountId: `acc-kakao-${s.id}`,
      // 한 매장은 운영 전(친구 0) 채널
      base: i === RV_STORES.length - 1 ? 0 : Math.round(300 + (s.avgDaily / 1_000_000) * 260 * (0.6 + rand(s.id + 'kk') * 0.8)),
      start: s.contractStart,
    })),
  ];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const back = (Date.parse(to) - Date.parse(d)) / 86_400_000;
    for (const c of chans) {
      if (d < c.start) continue;
      const v = c.base ? Math.max(0, Math.round(c.base * (1 - back / 1100) + rand(`${c.accountId}${d}`) * 3)) : 0;
      out.push({ date: d, storeId: c.storeId, accountId: c.accountId, metrics: { kakaoFriends: v } });
    }
  }
  return out;
}

// ── 인스타 위치 태그 ─────────────────────────────────
const IG_LOC: Record<string, IgLoc['setting']> = {};
function igLoc(handle: string): IgLoc {
  const s = STORES.find((x) => igHandle(x.links.insta) === handle);
  const name = s ? s.name : '안성깍두기 본사';
  const r = rand(handle + 'loc');
  const setting = handle in IG_LOC ? IG_LOC[handle] : r < 0.25 ? { place: { id: `10${rint(handle, 1e9, 9e9)}`, name: `${name} (직접 등록 페이지)` } } : r < 0.35 ? { off: true } : null;
  return {
    handle,
    setting,
    auto: r < 0.85 ? { id: `10${rint(handle + 'a', 1e9, 9e9)}`, name } : null,
    hasToken: r < 0.9,
  };
}

// ── 경로 ──────────────────────────────────────────────
export const routes: Route[] = [
  get('mkt/summary', () => summary()),
  get('mkt/inbox', listInbox),
  put('mkt/inbox/:id/reply', (ctx: Ctx) => {
    const x = findItem(ctx.params.id);
    if (x) {
      x.replyBody = String(ctx.body?.body ?? '');
      x.replyStatus = 'drafting';
      x.note = null;
    }
    return { ok: true, ...(x ?? {}) };
  }),
  post('mkt/inbox/:id/approve', (ctx: Ctx) => {
    const x = findItem(ctx.params.id);
    if (x) {
      x.replyBody = String(ctx.body?.body ?? x.replyBody ?? '');
      x.replyStatus = 'pending';
      x.note = null;
    }
    return { ok: true, ...(x ?? {}) };
  }),
  post('mkt/inbox/:id/posted', (ctx: Ctx) => {
    const x = findItem(ctx.params.id);
    if (x) {
      x.replyStatus = 'posted';
      x.repliedAt = new Date().toISOString();
      x.note = null;
    }
    return { ok: true, ...(x ?? {}) };
  }),
  post('mkt/inbox/:id/draft', (ctx: Ctx) => {
    const x = findItem(ctx.params.id);
    if (!x) return { body: '소중한 리뷰 감사합니다! 다음에도 맛있는 쭈꾸미로 보답할게요 🐙' };
    const body = makeReply(x, Date.now() % 7);
    x.replyBody = body;
    if (x.replyStatus === 'none' || x.replyStatus === 'failed') x.replyStatus = 'drafting';
    return { body };
  }),
  get('mkt/settings', () => ({ ...SETTINGS })),
  get('mkt/nv-auto/stores', () => nvStores()),
  put('mkt/settings', (ctx: Ctx) => {
    if (typeof ctx.body?.tone === 'string') SETTINGS.tone = ctx.body.tone;
    if (typeof ctx.body?.autoPost === 'boolean') SETTINGS.autoPost = ctx.body.autoPost;
    const b = (ctx.body ?? {}) as Partial<MktSettings> & { snsCh?: 'ig' | 'th'; nvStoreId?: string };
    const now = new Date().toISOString();
    if (Array.isArray(b.postTags)) SETTINGS.postTags = b.postTags;
    if (Array.isArray(b.samples)) SETTINGS.samples = b.samples;
    if (Array.isArray(b.bannedWords)) SETTINGS.bannedWords = b.bannedWords;
    if (typeof b.signature === 'string') SETTINGS.signature = b.signature;
    if (b.reviewTarget) SETTINGS.reviewTarget = b.reviewTarget;
    if (b.commentTarget) SETTINGS.commentTarget = b.commentTarget;
    if (b.snsCh) {
      if (b.snsAuto) SETTINGS.snsAuto[b.snsCh] = now;
      else delete SETTINGS.snsAuto[b.snsCh];
    }
    if (b.nvStoreId) {
      if (b.nvAuto) SETTINGS.nvAuto[b.nvStoreId] = now;
      else delete SETTINGS.nvAuto[b.nvStoreId];
    }
    return { ...SETTINGS };
  }),
  get('mkt/growth', (ctx: Ctx) => growth(ctx.query.get('unit') || 'week')),
  get('mkt/review-analysis', (ctx: Ctx) => reviewAnalysis(ctx.query.get('storeId') || '')),
  post('mkt/review-analysis', () => {
    ANALYZED_AT = new Date().toISOString();
    return { ok: true };
  }),
  post('mkt/reviews/import', (ctx: Ctx) => {
    const rows = Array.isArray(ctx.body?.rows) ? ctx.body.rows.length : 0;
    const skipped = Math.min(rows, Math.floor(rows / 6));
    return { added: rows - skipped, skipped };
  }),
  // 게시물
  get('mkt/posts', () => posts()),
  post('mkt/posts/captions', (ctx: Ctx) => captions(ctx.body ?? {})),
  post('mkt/posts/draft', async (ctx: Ctx) => {
    await new Promise((r) => setTimeout(r, 1500));
    return draft(String(ctx.body?.hint ?? ''));
  }),
  post('mkt/posts', (ctx: Ctx) => {
    const p = postFromBody(`post-${Date.now().toString(36)}`, ctx.body ?? {});
    posts().unshift(p);
    return p;
  }),
  put('mkt/posts/:id', (ctx: Ctx) => {
    const L = posts();
    const i = L.findIndex((x) => x.id === ctx.params.id);
    const p = postFromBody(ctx.params.id, ctx.body ?? {}, L[i]);
    if (i >= 0) L[i] = p;
    else L.unshift(p);
    return p;
  }),
  del('mkt/posts/:id', (ctx: Ctx) => {
    POSTS = posts().filter((x) => x.id !== ctx.params.id);
    return { ok: true };
  }),
  post('mkt/posts/:id/schedule', (ctx: Ctx) => {
    const p = posts().find((x) => x.id === ctx.params.id);
    if (p) {
      if (ctx.body?.now) {
        p.scheduledAt = new Date().toISOString();
        publishAll(p);
      } else {
        p.scheduledAt = ctx.body?.scheduledAt ?? p.scheduledAt;
        p.status = 'SCHEDULED';
      }
    }
    return p ?? { ok: true };
  }),
  post('mkt/posts/:id/now', (ctx: Ctx) => {
    const p = posts().find((x) => x.id === ctx.params.id);
    if (p) publishAll(p);
    return p ?? { ok: true };
  }),
  post('mkt/posts/:id/retry', (ctx: Ctx) => {
    const p = posts().find((x) => x.id === ctx.params.id);
    if (p) publishAll(p, (t) => t.status === 'failed' || t.status === 'canceled' || t.status === 'pending');
    return p ?? { ok: true };
  }),
  post('mkt/posts/:id/cancel', (ctx: Ctx) => {
    const p = posts().find((x) => x.id === ctx.params.id);
    if (p) {
      p.status = 'CANCELED';
      p.targets = p.targets.map((t) => (t.status === 'posted' ? t : { ...t, status: 'canceled', error: '예약 취소' }));
    }
    return p ?? { ok: true };
  }),
  // SNS
  post('mkt/sns/sync', () => ({ ok: true, newComments: 3 })),
  get('mkt/sns/:platform', (ctx: Ctx) => snsView(ctx.params.platform)),
  get('mkt/metrics', metrics),
  get('mkt/accounts', () => accounts()),
  post('mkt/accounts', (ctx: Ctx) => {
    const a: SAcc = { id: `acc-${Date.now().toString(36)}`, platform: String(ctx.body?.platform ?? 'kakao_channel'), handle: String(ctx.body?.handle ?? ''), name: String(ctx.body?.name ?? ''), storeIds: ctx.body?.storeIds ?? [] };
    accounts().push(a);
    return a;
  }),
  patch('mkt/accounts/:id', (ctx: Ctx) => {
    const a = accounts().find((x) => x.id === ctx.params.id);
    if (!a) return { id: ctx.params.id, platform: 'kakao_channel', handle: '', name: '', storeIds: [], ...ctx.body };
    Object.assign(a, ctx.body ?? {});
    return a;
  }),
  get('mkt/ig-location', (ctx: Ctx) => igLoc((ctx.query.get('handle') || HQ_HANDLE).toLowerCase())),
  put('mkt/ig-location', (ctx: Ctx) => {
    const h = String(ctx.body?.handle || HQ_HANDLE).toLowerCase();
    const b = ctx.body ?? {};
    IG_LOC[h] = b.off ? { off: true } : b.place ? { place: { id: String(b.place).replace(/\D/g, '').slice(0, 15) || '100987654321', name: String(b.place).replace(/^https?:\/\/(www\.)?/, '') } } : null;
    return igLoc(h);
  }),
];
