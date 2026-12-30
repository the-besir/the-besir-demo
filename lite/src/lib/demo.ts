'use client';

/**
 * 데모 백엔드 (서버 없이 화면 확인용). 브라우저 메모리에만 있고 새로고침하면 처음으로 돌아간다.
 * 맥미니 · AI 처리 시간을 흉내 내려고 몇 초씩 늦게 바뀐다.
 */
import {
  CHANNELS,
  DELIVERY_SALES,
  PLANS,
  type ConsentKind,
  type ConsentState,
  type AiJobState,
  type Analytics,
  type CaptionDraft,
  type ChannelKey,
  type Connection,
  type HomeSummary,
  type InboxItem,
  type Me,
  type Payment,
  type Post,
  type PostTemplate,
  type SalesDay,
  type SalesOrder,
  type SalesSum,
  type Sentiment,
  type ToneTemplate,
  type Store,
  type Subscription,
} from '@lite/shared';
import type { Api } from './api';

const H = 3600_000;
const D = 24 * H;
const now = () => Date.now();
const iso = (t: number) => new Date(t).toISOString();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const uid = () => Math.random().toString(36).slice(2, 10);

/** 올린 사진을 작게 줄인 그림 글자. 데모에는 저장소가 없어서, 쓰다가 나갔다 와도 사진이 남게 기기에 함께 둔다 */
async function smallImage(file: Blob) {
  const bm = await createImageBitmap(file).catch(() => null);
  if (!bm) return URL.createObjectURL(file);
  const k = Math.min(1, 900 / Math.max(bm.width, bm.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bm.width * k);
  c.height = Math.round(bm.height * k);
  c.getContext('2d')?.drawImage(bm, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

const IMG = (seed: string, w = 600, h = 600) => `https://picsum.photos/seed/${seed}/${w}/${h}`;

/* ───────── 매장 ───────── */

const tone = (signature: string): Store['tone'] => ({
  samples: ['찾아주셔서 감사합니다! 다음에 오시면 더 맛있게 준비해 둘게요 :)'],
  style: 'friendly',
  emoji: true,
  signature,
  bannedWords: [],
  templateId: 't1',
  autoReply: { enabled: true, minRating: 4, at: 'now' },
});

const stores: Store[] = [
  { id: 's1', name: '온기식당 연남점', industry: 'korean', address: '서울 마포구 성미산로 161', placeId: '1938274651', tone: tone('- 온기식당 사장 드림'), createdAt: iso(now() - 40 * D) },
  { id: 's2', name: '온기커피 망원점', industry: 'cafe', address: '서울 마포구 포은로 88', placeId: '1938274999', tone: tone('- 온기커피'), createdAt: iso(now() - 12 * D) },
];

/* ───────── 리뷰 · 댓글 ───────── */

type Seed = [ch: InboxItem['channel'], author: string, rating: number | null, body: string, sent: Sentiment, topics: string[], hoursAgo: number, replied: boolean, extra?: Partial<InboxItem>];

const S1: Seed[] = [
  ['naver', '맛집탐방러', 2, '고기는 맛있는데 주문하고 40분 넘게 기다렸어요. 직원분들도 너무 바빠 보여서 추가 주문하기가 눈치 보였네요. 웨이팅 관리 좀 해주셨으면 합니다.', 'neg', ['대기', '친절'], 2, false, { tags: ['저녁 식사', '친구'], visitCount: 1 }],
  ['naver', '연남동주민', 5, '된장찌개가 진짜 집밥 맛이에요! 반찬도 매번 바뀌고 리필도 친절하게 해주셔서 일주일에 두 번은 오는 것 같아요 ㅎㅎ', 'pos', ['맛', '반찬', '친절', '재방문'], 5, false, { tags: ['점심', '혼밥'], visitCount: 7, photos: [IMG('doenjang')] }],
  ['naver', 'hyejin_k', 4, '제육볶음 불향이 좋아요. 다만 양이 조금 줄어든 느낌? 그래도 가격 생각하면 만족합니다.', 'mix', ['맛', '양', '가격'], 9, false, { tags: ['점심'], visitCount: 3 }],
  ['ig', 'foodie.seoul', null, '여기 웨이팅 몇 시쯤 덜해요?? 주말에 가보려구요 🙏', 'neu', ['대기'], 3, false, { post: { caption: '오늘의 정식 🍚 제육 + 된장찌개', thumb: IMG('jeyuk', 200, 200), url: null } }],
  ['naver', '퇴근길한끼', 5, '혼밥하기 좋은 분위기! 1인 세트 구성 너무 좋고 사장님이 너무 친절하세요.', 'pos', ['분위기', '메뉴', '친절'], 20, false, { tags: ['혼밥', '저녁 식사'], visitCount: 2 }],
  ['th', 'mapo.eats', null, '온기식당 김치찌개 진짜 미쳤다… 돼지고기 듬뿍', 'pos', ['맛', '양'], 26, false, { post: { caption: '비 오는 날엔 김치찌개 ☔️', thumb: null, url: null } }],
  ['bm', '연남야식단', 5, '김치찌개 국물이 하나도 안 새고 뜨끈하게 왔어요. 고기도 넉넉해서 둘이 먹고 남았습니다!', 'pos', ['맛', '양', '포장'], 1, false, { tags: ['돼지고기 김치찌개', '계란말이'], visitCount: 4 }],
  ['cpe', '집콕러', 2, '맛은 있는데 계란말이가 빠져서 왔어요. 요청사항도 못 보신 것 같아요.', 'neg', ['누락'], 7, false, { tags: ['제육볶음 정식', '계란말이'], visitCount: 1 }],
  ['ygy', '배고픈오후', 4, '제육이 불향 나고 맛있어요. 밥이 조금만 더 많으면 좋겠어요.', 'mix', ['맛', '양'], 13, false, { tags: ['제육볶음 정식'], visitCount: 2 }],
  ['naver', '깔끔쟁이', 3, '음식은 괜찮았는데 테이블이 좀 끈적였어요. 청소 신경 써주세요.', 'neg', ['청결', '맛'], 30, false, { tags: ['가족'], visitCount: 1 }],
  ['naver', '고기러버', 5, '삼겹살 두께 실화인가요? 직원분이 직접 구워주셔서 편했어요. 된장찌개 서비스 감동 ㅠㅠ', 'pos', ['맛', '친절', '양'], 50, true, { tags: ['회식', '저녁 식사'], visitCount: 1, photos: [IMG('samgyup'), IMG('samgyup2')] }],
  ['ig', 'yoon_daily', null, '사장님 여기 주차 가능한가요?', 'neu', ['주차'], 54, true, { post: { caption: '새 메뉴 출시! 🔥 직화 불고기', thumb: IMG('bulgogi', 200, 200), url: null } }],
  ['naver', '점심원정대', 4, '가성비 최고. 단체로 가도 자리 잘 잡아주세요. 다만 주차가 어려워요.', 'mix', ['가격', '주차'], 72, true, { tags: ['회식'], visitCount: 4 }],
  ['naver', 'minsu88', 1, '예약했는데 자리가 없다고 30분 기다리라고 하셨어요. 사과도 제대로 못 받았습니다.', 'neg', ['대기', '친절'], 96, true, { tags: ['예약'], visitCount: 1 }],
  ['bm', '성산동김씨', 5, '비 오는 날마다 시켜 먹어요. 된장찌개는 여기가 제일이에요.', 'pos', ['맛', '재방문'], 78, true, { tags: ['된장찌개', '공깃밥'], visitCount: 11 }],
  ['naver', '집밥그리움', 5, '엄마가 해준 밥 같아요. 계란말이 꼭 드세요!!', 'pos', ['맛', '메뉴'], 120, true, { tags: ['점심'], visitCount: 5 }],
];

const S2: Seed[] = [
  ['naver', '라떼중독', 5, '오트라떼 고소하고 진해요. 창가 자리 햇살 맛집 ☀️', 'pos', ['맛', '분위기'], 4, false, { tags: ['카페', '데이트'], visitCount: 2 }],
  ['naver', 'workfromcafe', 3, '콘센트 자리가 너무 적어요. 커피는 맛있습니다.', 'mix', ['분위기', '맛'], 28, false, { tags: ['작업'], visitCount: 6 }],
  ['ig', 'mangwon.bread', null, '휘낭시에 오늘도 있나요?!', 'neu', ['메뉴'], 7, false, { post: { caption: '오늘 구운 휘낭시에 🧈', thumb: IMG('financier', 200, 200), url: null } }],
];

function build(storeId: string, seeds: Seed[]): InboxItem[] {
  return seeds.map(([channel, author, rating, body, sentiment, topics, hoursAgo, replied, extra], i) => {
    const drafts = draftsFor(author, sentiment, topics, channel);
    return {
      id: `${storeId}-r${i + 1}`,
      storeId,
      channel,
      kind: channel === 'ig' || channel === 'th' ? 'comment' : 'review',
      author,
      rating,
      body,
      photos: [],
      tags: [],
      visitCount: null,
      writtenAt: iso(now() - hoursAgo * H),
      post: null,
      ai: { sentiment, topics, note: sentiment === 'neg' || sentiment === 'mix' ? noteFor(topics) : null },
      drafts,
      reply: replied
        ? { status: 'posted', body: drafts[0], at: iso(now() - (hoursAgo - 2) * H), error: null, auto: i % 3 === 0 }
        : { status: 'ready', body: null, at: null, error: null, auto: false },
      url: null,
      ...extra,
    } satisfies InboxItem;
  });
}

function noteFor(topics: string[]) {
  if (topics.includes('누락')) return '메뉴 누락';
  if (topics.includes('대기')) return '대기 시간 · 응대 불만';
  if (topics.includes('청결')) return '테이블 청결 불만';
  if (topics.includes('양')) return '양이 줄었다는 의견';
  if (topics.includes('주차')) return '주차 불편';
  return '개선 의견';
}

function draftsFor(author: string, s: Sentiment, topics: string[], ch: InboxItem['channel']): string[] {
  const name = author.replace(/[_.\d]+$/, '') || '고객';
  if (ch === 'ig' || ch === 'th') {
    if (topics.includes('대기')) return ['평일 오후 2~5시가 가장 여유로워요! 주말은 오픈 직후 추천드려요 😊', '주말엔 11시 오픈 직후가 제일 한산해요. 기다리고 있을게요!', '오후 3시쯤 오시면 바로 앉으실 수 있어요 🙌'];
    if (topics.includes('주차')) return ['건물 뒤편에 2대 주차 가능하고, 근처 공영주차장도 있어요!', '가게 뒤 2대까지 가능해요. 만차면 연남 공영주차장 이용해 주세요 🚗', '주차 2대 가능합니다! 미리 전화 주시면 자리 확인해 드릴게요.'];
    if (topics.includes('메뉴')) return ['네! 오늘도 넉넉히 구웠어요 🧈 오후 3시 전에 오시면 확실해요!', '오늘 휘낭시에 있어요~ 빨리 오세요 😆', '있습니다! 오늘은 소금 휘낭시에도 같이 나왔어요 🙌'];
    return ['감사합니다 🙏 오늘도 든든하게 준비해 둘게요!', '좋아해 주셔서 너무 기뻐요! 또 놀러 오세요 🔥', '이런 말씀에 힘이 납니다 😊 감사해요!'];
  }
  if (s === 'neg') {
    if (topics.includes('누락'))
      return [
        `${name}님, 주문하신 계란말이가 빠져서 정말 죄송합니다. 포장할 때 주문서를 한 번 더 맞춰 보도록 바꿨어요. 가게로 연락 주시면 빠진 메뉴는 바로 챙겨 드리겠습니다.`,
        `기다리신 메뉴가 빠져 속상하셨을 것 같아요. 죄송합니다. 요청사항까지 꼼꼼히 확인하고 보내 드리겠습니다.`,
        `확인이 부족했습니다. 죄송합니다. 다음 주문 때는 빠짐없이 정성껏 준비하겠습니다.`,
      ];
    if (topics.includes('대기'))
      return [
        `${name}님, 오래 기다리시게 해서 정말 죄송합니다. 저녁 피크 시간에 주문이 몰려 조리가 늦어졌어요. 이번 주부터 저녁 시간대 홀 직원을 한 명 더 두기로 했습니다. 다음 방문 때는 더 빠르고 편하게 모시겠습니다.`,
        `불편을 드려 죄송합니다. 말씀해 주신 대기 시간과 응대 부분, 직원들과 바로 이야기 나눴어요. 다시 찾아주시면 꼭 달라진 모습 보여드리겠습니다.`,
        `소중한 시간 내어 와주셨는데 기다리게 해드려 마음이 무겁습니다. 바쁜 시간에도 추가 주문 편하게 하실 수 있도록 테이블 호출벨을 설치하겠습니다. 죄송하고 감사합니다.`,
      ];
    if (topics.includes('청결'))
      return [
        `${name}님, 불쾌하셨을 텐데 말씀해 주셔서 감사합니다. 테이블 정리 순서를 다시 점검했고, 손님 바뀔 때마다 두 번 닦도록 하겠습니다. 다음엔 깨끗한 자리로 모실게요.`,
        `청결 부분 정말 죄송합니다. 바로 개선하겠습니다. 음식은 괜찮으셨다니 다행이에요. 다시 한번 기회 주세요!`,
        `지적해 주신 부분 직원 모두와 공유했습니다. 앞으로 더 꼼꼼히 관리하겠습니다. 감사합니다.`,
      ];
    return [
      `${name}님, 실망스러운 경험을 드려 진심으로 죄송합니다. 예약 확인 과정에 착오가 있었어요. 예약 관리 방식을 바꿨고, 다음 방문 때 꼭 제대로 모시고 싶습니다.`,
      `불편하셨던 점 정말 죄송합니다. 말씀해 주신 내용 그대로 받아들이고 고치겠습니다.`,
      `제대로 사과드리지 못해 죄송합니다. 직접 연락 주시면 꼭 다시 사과드리고 싶어요.`,
    ];
  }
  if (s === 'mix')
    return [
      `${name}님, 좋게 봐주셔서 감사해요! 말씀해 주신 ${topics.includes('양') ? '양' : topics.includes('주차') ? '주차' : '부분'} 의견도 꼭 반영해서 더 만족하실 수 있게 준비하겠습니다 😊`,
      `소중한 후기 감사합니다! 아쉬우셨던 점은 바로 개선해 볼게요. 다음에 또 들러주세요!`,
      `맛있게 드셔주셔서 감사합니다. 솔직한 의견 덕분에 더 나아질 수 있어요. 또 뵐게요 🙏`,
    ];
  return [
    `${name}님, 이렇게 따뜻한 리뷰 정말 감사합니다! ${topics.includes('반찬') ? '반찬은 매일 아침 직접 만들고 있어요. ' : ''}다음에 오시면 더 맛있게 준비해 둘게요 😊`,
    `자주 찾아주셔서 늘 감사해요! 덕분에 오늘도 힘이 납니다. 또 뵐게요 🙌`,
    `좋은 말씀 감사합니다 ☺️ 앞으로도 정성껏 준비하겠습니다!`,
  ];
}

const inbox: InboxItem[] = [...build('s1', S1), ...build('s2', S2)];

/* ───────── 게시물 ───────── */

const posts: Post[] = ([
  {
    id: 'p1', storeId: 's1', memo: '비 오는 날 김치찌개', caption: '비 오는 날엔 역시 김치찌개 ☔️\n돼지고기 듬뿍 넣고 푹 끓였어요.\n오늘 저녁 따끈하게 어떠세요?', hashtags: ['연남동맛집', '김치찌개', '혼밥'],
    media: [{ url: IMG('kimchi', 800, 1000), kind: 'image' }], channels: ['ig', 'th'], scheduledAt: null, status: 'done',
    targets: [{ channel: 'ig', caption: '', status: 'done', url: null, error: null }, { channel: 'th', caption: '', status: 'done', url: null, error: null }],
    stats: { likes: 128, comments: 14, reach: 2310 }, createdAt: iso(now() - 2 * D),
  },
  {
    id: 'p2', storeId: 's1', memo: '신메뉴 직화 불고기', caption: '새 메뉴 출시! 🔥\n직화로 한 번 더 구운 불고기, 불향 가득합니다.', hashtags: ['연남동', '불고기', '신메뉴'],
    media: [{ url: IMG('bulgogi', 800, 1000), kind: 'image' }], channels: ['ig', 'reel'], scheduledAt: iso(now() + 20 * H), status: 'scheduled',
    targets: [{ channel: 'ig', caption: '', status: 'pending', url: null, error: null }, { channel: 'reel', caption: '', status: 'pending', url: null, error: null }],
    stats: null, createdAt: iso(now() - 5 * H),
  },
  {
    id: 'p3', storeId: 's1', memo: '점심 정식', caption: '오늘의 정식 🍚 제육 + 된장찌개\n든든한 점심 드시고 가세요!', hashtags: ['점심메뉴', '연남동밥집'],
    media: [{ url: IMG('jeyuk', 800, 1000), kind: 'image' }], channels: ['ig'], scheduledAt: null, status: 'done',
    targets: [{ channel: 'ig', caption: '', status: 'done', url: null, error: null }], stats: { likes: 86, comments: 9, reach: 1540 }, createdAt: iso(now() - 6 * D),
  },
] as Omit<Post, 'templateId'>[]).map((p) => ({ ...p, templateId: null }));

/* ───────── 매출 (배달앱) ───────── */

// 홀 매출은 포스(pos)에서 온다. 원본 앱에는 아직 없다
const SALES: ChannelKey[] = ['pos', ...DELIVERY_SALES];
const hasSales = (ch: ChannelKey) => SALES.includes(ch);
const ymd = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const BASE: Partial<Record<ChannelKey, number>> = { pos: 986_000, bm: 412_000, cpe: 296_000, ygy: 94_000, bdtg: 58_000 };
/** 요일마다 다른 매출 (일 ~ 토) */
const DOW = [1.34, 0.82, 0.86, 0.92, 0.98, 1.22, 1.42];
const rate = (s: string) => ([...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7) % 100) / 100;

function salesDay(channel: ChannelKey, date: string): SalesDay | null {
  const today = ymd(now());
  if (date > today) return null;
  const d = new Date(`${date}T12:00:00`);
  const h = new Date();
  // 오늘은 지금 시각만큼만 (이른 아침에도 화면이 비지 않게 3할부터)
  const part = date === today ? Math.min(1, Math.max(0.3, (h.getHours() + h.getMinutes() / 60 - 10) / 12)) : 1;
  const amount = Math.round(((BASE[channel] ?? 0) * DOW[d.getDay()] * (0.84 + rate(channel + date) * 0.32) * part) / 100) * 100;
  // 요기요 · 배달특급은 정산을 주지 않는다
  const paid = channel === 'bm' || channel === 'cpe';
  const fee = paid ? Math.round(amount * (channel === 'bm' ? 0.112 : 0.108)) : 0;
  const deliveryCost = paid ? Math.round(amount * 0.138) : 0;
  return { channel, date, orders: Math.max(1, Math.round(amount / (channel === 'pos' ? 34_800 : 21_400))), amount, fee, deliveryCost, settle: paid ? amount - fee - deliveryCost : 0, cancelled: rate(date + channel) > 0.86 ? 1 : 0 };
}
const sumOf = (L: SalesSum[]): SalesSum => {
  const t: SalesSum = { orders: 0, amount: 0, fee: 0, deliveryCost: 0, settle: 0, cancelled: 0 };
  for (const x of L) for (const k of Object.keys(t) as (keyof SalesSum)[]) t[k] += x[k];
  return t;
};
const MENU: [name: string, price: number, share: number][] = [
  ['돼지고기 김치찌개', 11_000, 0.27], ['제육볶음 정식', 12_500, 0.22], ['된장찌개', 10_000, 0.15], ['직화 불고기', 15_900, 0.12], ['계란말이', 8_000, 0.08],
];
const salesChannels = (storeId: string) => SALES.filter((ch) => connOf(storeId, ch).status === 'connected');

/* ───────── 연결 · 구독 ───────── */

const conns: Connection[] = [];
function connOf(storeId: string, channel: ChannelKey): Connection {
  let c = conns.find((x) => x.storeId === storeId && x.channel === channel);
  if (!c) {
    // 두 번째 매장은 인스타만: 게시글 화면에서 '스레드 연결 안 됨' 안내를 보여 준다
    const connected = (storeId === 's1' ? ['naver', 'ig', 'th', 'bm', 'cpe', 'ygy', 'pos'] : ['ig']).includes(channel);
    c = {
      id: `c-${storeId}-${channel}`,
      storeId,
      channel,
      status: connected ? 'connected' : 'none',
      account: connected ? (channel === 'ig' || channel === 'th' ? (storeId === 's1' ? '@ongi.yeonnam' : '@ongi.coffee') : 'on***') : null,
      lastSyncAt: connected ? iso(now() - (hasSales(channel) ? 3 : 25) * 60_000) : null,
      error: null,
      challenge: null,
    };
    conns.push(c);
  }
  return c;
}

// 데모는 모든 화면을 보여 주려고 '구독 중 · 카드 등록 · 처음 시작 완료' 상태로 시작한다
let sub: Subscription = {
  plan: 'plus',
  status: 'active',
  cycle: 'monthly',
  trialEndsAt: null,
  currentPeriodEnd: iso(now() + 27 * D),
  cancelAtPeriodEnd: false,
  usage: { aiReplies: 142, aiPosts: 6, stores: 2 },
  card: { brand: '신한카드', last4: '4821' },
};
const payments: Payment[] = [
  { id: 'pay2', userId: 'u1', amount: PLANS.plus.monthly, plan: 'plus', status: 'paid', paidAt: iso(now() - 3 * D), receiptUrl: null },
  { id: 'pay1', userId: 'u1', amount: PLANS.plus.monthly, plan: 'plus', status: 'paid', paidAt: iso(now() - 34 * D), receiptUrl: null },
];
const consents: ConsentState[] = [
  { kind: 'thirdParty', agreed: true, at: iso(now() - 34 * D) },
  { kind: 'marketing', agreed: false, at: iso(now() - 34 * D) },
];

/** 데모 결제창(lib/brandpay.ts)이 카드를 '등록'했을 때 */
export function demoRegisterCard() {
  sub = { ...sub, card: sub.card ?? { brand: '신한카드', last4: '4821' } };
}

function setupState(): Me['setup'] {
  const st = (ch: ChannelKey) => (conns.some((c) => c.channel === ch && c.status === 'connected') ? 'connected' : 'none') as Me['setup']['naver'];
  return { card: !!sub.card, naver: st('naver'), ig: st('ig'), th: st('th'), done: true };
}

const profile = { name: '김온기', phone: '010-1234-5678' as string | null, gender: 'F' as Me['gender'], ageRange: '30-39' as Me['ageRange'] };
const me = (): Me => ({
  id: 'u1',
  email: 'ongi@example.com',
  role: 'OWNER',
  ...profile,
  logins: ['kakao'],
  profileComplete: !!(profile.name && profile.phone && profile.gender && profile.ageRange),
  subscription: sub,
  setup: setupState(),
});

/* ───────── 템플릿 (운영자가 등록) ───────── */

const toneTemplates: ToneTemplate[] = [
  { id: 't1', name: '다정한 사장님', description: '따뜻하고 친근하게', guide: '단골에게 말하듯 따뜻하고 친근하게 쓴다.', samples: ['맛있게 드셔 주셔서 정말 감사해요! 다음에 오시면 더 정성껏 준비할게요 :)'], emoji: true, active: true, order: 1 },
  { id: 't2', name: '정중한 사장님', description: '깔끔하고 예의 바르게', guide: '존댓말로 정중하고 깔끔하게 쓴다.', samples: ['소중한 리뷰 남겨 주셔서 감사합니다. 다음 방문도 기다리겠습니다.'], emoji: false, active: true, order: 2 },
  { id: 't3', name: '밝은 사장님', description: '활기차고 유쾌하게', guide: '밝고 활기차게, 짧은 문장으로 쓴다.', samples: ['와 이렇게 좋은 리뷰라니요! 덕분에 오늘 하루 힘이 나요 😊'], emoji: true, active: true, order: 3 },
  { id: 't4', name: '차분한 사장님', description: '담백하고 차분하게', guide: '담백하고 차분하게, 꾸밈 없이 쓴다.', samples: ['방문해 주셔서 감사합니다. 늘 같은 맛으로 준비하겠습니다.'], emoji: false, active: true, order: 4 },
];

const postTemplates: PostTemplate[] = [
  {
    id: 'p1', name: '오늘의 메뉴', description: '위에 큰 제목, 아래 매장 이름 띠', ratio: '4:5', frameUrl: null, kinds: ['image', 'video'], active: true, order: 1,
    slots: [
      { key: 'headline', label: '제목', placeholder: '오늘의 메뉴', x: 0.08, y: 0.07, w: 0.84, size: 0.085, color: '#ffffff', align: 'left', weight: 900, background: null, maxLength: 20 },
      { key: 'storeName', label: '매장 이름', placeholder: '', x: 0.08, y: 0.9, w: 0.84, size: 0.042, color: '#111111', align: 'center', weight: 700, background: '#ffffffe6', maxLength: 24 },
    ],
  },
  {
    id: 'p2', name: '릴스 자막', description: '세로 영상 가운데 아래 자막', ratio: '9:16', frameUrl: null, kinds: ['video', 'image'], active: true, order: 2,
    slots: [
      { key: 'caption', label: '자막', placeholder: '갓 나온 따끈한 한 그릇', x: 0.1, y: 0.72, w: 0.8, size: 0.06, color: '#ffffff', align: 'center', weight: 700, background: '#00000099', maxLength: 30 },
      { key: 'storeName', label: '매장 이름', placeholder: '', x: 0.1, y: 0.06, w: 0.8, size: 0.04, color: '#ffffff', align: 'center', weight: 700, background: null, maxLength: 24 },
    ],
  },
  {
    id: 'p3', name: '정사각 소식', description: '가운데 한 줄 소식', ratio: '1:1', frameUrl: null, kinds: ['image'], active: true, order: 3,
    slots: [{ key: 'news', label: '소식', placeholder: '이번 주 신메뉴 출시', x: 0.1, y: 0.42, w: 0.8, size: 0.07, color: '#ffffff', align: 'center', weight: 900, background: '#5b4de6cc', maxLength: 20 }],
  },
];

/* ───────── AI 작업 흉내 ───────── */

const jobs = new Map<string, AiJobState & { doneAt: number; make: () => unknown }>();
function startJob<T>(ms: number, make: () => T): AiJobState<T> {
  const id = 'job-' + uid();
  jobs.set(id, { id, status: 'queued', result: null, error: null, ahead: 1, doneAt: now() + ms, make });
  return { id, status: 'queued', result: null, error: null, ahead: 1 };
}

function captionsFor(memo: string, storeName: string): CaptionDraft[] {
  const m = memo.trim() || '오늘의 메뉴';
  return [
    { title: '따뜻한 소개', caption: `${m} 준비했어요 🍲\n정성껏 만든 한 그릇, 오늘 ${storeName}에서 만나요.\n\n📍 연남동 · 매일 11:00 ~ 21:30`, hashtags: ['연남동맛집', '오늘뭐먹지', m.replace(/\s/g, '')] },
    { title: '짧고 굵게', caption: `${m} 🔥\n이건 못 참지.`, hashtags: ['맛집스타그램', '연남동', '먹스타그램'] },
    { title: '이벤트 느낌', caption: `[이번 주 한정] ${m}\n이 게시물 보여주시면 음료 1잔 서비스 🥤\n친구 태그하고 같이 오세요!`, hashtags: ['연남동이벤트', '서비스', '친구랑'] },
  ];
}

/* ───────── API ───────── */

function yesterdayOf(storeId: string): HomeSummary['salesYesterday'] {
  const chs = salesChannels(storeId);
  if (!chs.length) return null;
  const at = (n: number) => sumOf(chs.map((c) => salesDay(c, ymd(now() - n * D))!)).amount;
  return { value: at(1), vsLastWeek: +((at(1) / at(8) - 1) * 100).toFixed(1) };
}

function storeInbox(storeId: string) {
  return inbox.filter((i) => i.storeId === storeId);
}

export const demoApi: Api = {
  async me() {
    await sleep(150);
    return me();
  },
  async saveProfile(v) {
    await sleep(300);
    Object.assign(profile, { name: v.name, phone: v.phone, gender: v.gender, ageRange: v.ageRange });
    return me();
  },
  async naverConnect(v) {
    await sleep(500);
    const store = stores[0];
    const c = await demoApi.connect(store.id, 'naver', v);
    return { store, connection: c };
  },
  async toneTemplates() {
    await sleep(150);
    return toneTemplates;
  },
  async postTemplates() {
    await sleep(150);
    return postTemplates;
  },
  async stores() {
    await sleep(150);
    return stores;
  },
  async searchPlaces(q) {
    await sleep(400);
    if (!q.trim()) return [];
    return [
      { placeId: '1938274651', name: `${q} 연남점`, address: '서울 마포구 성미산로 161', category: '한식' },
      { placeId: '1938274652', name: `${q} 본점`, address: '서울 마포구 동교로 212', category: '한식' },
      { placeId: '1938274653', name: `${q}`, address: '경기 성남시 분당구 정자일로 95', category: '음식점' },
    ];
  },
  async createStore(v) {
    await sleep(500);
    const s: Store = { id: 's' + uid(), ...v, tone: tone(`- ${v.name}`), createdAt: iso(now()) };
    stores.push(s);
    inbox.push(...build(s.id, S1.slice(0, 6).map((x): Seed => [x[0], x[1], x[2], x[3], x[4], x[5], x[6], false, x[8]])));
    return s;
  },
  async updateStore(id, v) {
    await sleep(300);
    const s = stores.find((x) => x.id === id)!;
    Object.assign(s, v, v.tone ? { tone: { ...s.tone, ...v.tone } } : {});
    return s;
  },
  async home(storeId) {
    await sleep(250);
    const items = storeInbox(storeId);
    const todo = items.filter((i) => i.reply.status !== 'posted' && i.reply.status !== 'queued');
    const c = connOf(storeId, 'naver');
    const tasks: HomeSummary['tasks'] = [];
    const neg = todo.filter((i) => i.ai.sentiment === 'neg');
    if (neg.length) tasks.push({ id: 't1', kind: 'reply_neg', title: `불만 리뷰 ${neg.length}개에 답해 주세요`, detail: '부정 리뷰는 하루 안에 답하면 재방문이 늘어요', href: '/inbox?sentiment=neg' });
    if (todo.length - neg.length > 0) tasks.push({ id: 't2', kind: 'reply', title: `답글 ${todo.length - neg.length}개 준비됐어요`, detail: '확인하고 한 번에 등록할 수 있어요', href: '/inbox' });
    if (c.status !== 'connected') tasks.push({ id: 't3', kind: 'connect', title: '네이버 플레이스를 연결해 주세요', detail: '연결하면 앱에서 바로 답글을 달 수 있어요', href: '/settings/connections' });
    tasks.push({ id: 't4', kind: 'post', title: '이번 주 게시물을 올려 보세요', detail: '칭찬이 많은 "반찬"을 주제로 써 볼까요?', href: '/posts/new?memo=매일 아침 만드는 반찬' });
    const week = Array.from({ length: 7 }, (_, k) => {
      const t = now() - (6 - k) * D;
      return { date: iso(t), reviews: [3, 5, 2, 6, 4, 7, 5][k], rating: [4.4, 4.5, 4.3, 4.5, 4.6, 4.5, 4.6][k] };
    });
    return {
      storeId,
      todo: todo.length,
      todoNeg: neg.length,
      rating: { value: storeId === 's1' ? 4.58 : 4.71, delta7d: 0.06 },
      reviews7d: 32,
      reviewsDelta: 6,
      followers: { value: storeId === 's1' ? 2847 : 913, delta7d: 41 },
      salesYesterday: yesterdayOf(storeId),
      tasks,
      highlights: { praise: ['반찬이 매번 바뀌고 맛있다', '사장님 · 직원이 친절하다', '혼밥하기 좋다'], complaints: ['저녁 시간 대기가 길다', '테이블 청결'] },
      week,
    };
  },
  async analytics(storeId, days) {
    await sleep(300);
    const trend = Array.from({ length: days }, (_, k) => {
      const t = now() - (days - 1 - k) * D;
      return { date: iso(t), rating: +(4.35 + Math.sin(k / 4) * 0.12 + k * 0.006).toFixed(2), reviews: Math.max(0, Math.round(4 + Math.sin(k / 2) * 2.5 + (k % 7 === 5 ? 3 : 0))) };
    });
    const follow = Array.from({ length: days }, (_, k) => ({ date: iso(now() - (days - 1 - k) * D), ig: 2600 + k * 8 + Math.round(Math.sin(k) * 6), th: 410 + k * 3 }));
    return {
      storeId,
      days,
      sentiment: { pos: 68, mix: 14, neg: 9, neu: 9 },
      topics: [
        { topic: '맛', pos: 52, neg: 3 },
        { topic: '친절', pos: 31, neg: 4 },
        { topic: '반찬', pos: 22, neg: 0 },
        { topic: '대기', pos: 2, neg: 11 },
        { topic: '가격', pos: 14, neg: 2 },
        { topic: '양', pos: 9, neg: 5 },
        { topic: '청결', pos: 4, neg: 3 },
        { topic: '주차', pos: 0, neg: 4 },
      ],
      ratingTrend: trend,
      followerTrend: follow,
      summary: {
        praise: ['된장찌개 · 계란말이 등 "집밥 같은 맛" 칭찬이 가장 많아요', '반찬이 매일 바뀌는 점을 단골이 좋아해요', '혼밥 1인 세트 만족도가 높아요'],
        complaints: ['저녁 6~8시 대기 · 응대 불만이 2주째 늘고 있어요', '테이블 청결 지적이 이번 달 3건 있었어요', '주차 문의가 꾸준해요'],
        todo: ['저녁 피크에 홀 인력 1명 보강 또는 호출벨 설치', '주차 안내를 플레이스 정보 · 인스타 하이라이트에 추가', '"반찬"을 주제로 이번 주 게시물 올리기'],
        updatedAt: iso(now() - 6 * H),
      },
      replyRate: 0.86,
      avgReplyHours: 5.2,
      reports: [
        { id: 'w1', week: '12월 2주', title: '별점 4.6 유지 · 대기 불만 증가' },
        { id: 'w2', week: '12월 1주', title: '리뷰 32개 · 반찬 칭찬 1위' },
        { id: 'w3', week: '11월 4주', title: '인스타 팔로워 +120' },
      ],
    } satisfies Analytics;
  },
  async sales(storeId, from, to) {
    await sleep(250);
    const chs = salesChannels(storeId);
    const days: SalesDay[] = [];
    for (let t = +new Date(`${from}T12:00:00`); ymd(t) <= to; t += D) for (const ch of chs) days.push(...[salesDay(ch, ymd(t))].filter((x) => x !== null));
    const total = sumOf(days);
    return {
      from,
      to,
      days,
      total,
      channels: chs.map((channel) => ({ channel, label: CHANNELS[channel].label, ...sumOf(days.filter((d) => d.channel === channel)) })).sort((a, b) => b.amount - a.amount),
      menus: MENU.map(([name, price, share]) => ({ name, qty: Math.round((total.amount * share) / price), amount: Math.round(total.amount * share) })).sort((a, b) => b.qty - a.qty),
      sync: chs.map((channel) => ({ channel, lastAt: connOf(storeId, channel).lastSyncAt })),
    };
  },
  async salesOrders(storeId, date) {
    await sleep(200);
    const chs = salesChannels(storeId);
    if (!chs.length) return { orders: [] };
    const end = date === ymd(now()) ? now() : +new Date(`${date}T21:20:00`);
    const L: [ch: ChannelKey, minAgo: number, items: SalesOrder['items'], pay: number, service: SalesOrder['service']][] = [
      ['pos', 2, [{ name: '제육볶음 정식', qty: 2 }, { name: '된장찌개', qty: 1 }], 35_000, 'hall'],
      ['bm', 4, [{ name: '돼지고기 김치찌개', qty: 2 }, { name: '계란말이', qty: 1 }], 30_000, 'delivery'],
      ['cpe', 11, [{ name: '제육볶음 정식', qty: 1 }], 15_500, 'delivery'],
      ['pos', 15, [{ name: '직화 불고기', qty: 2 }, { name: '돼지고기 김치찌개', qty: 1 }], 42_800, 'hall'],
      ['bm', 19, [{ name: '직화 불고기', qty: 2 }, { name: '된장찌개', qty: 1 }], 41_800, 'delivery'],
      ['ygy', 32, [{ name: '제육볶음 정식', qty: 2 }], 25_000, 'takeout'],
      ['pos', 38, [{ name: '돼지고기 김치찌개', qty: 3 }, { name: '계란말이', qty: 1 }], 41_000, 'hall'],
      ['cpe', 47, [{ name: '된장찌개', qty: 2 }, { name: '계란말이', qty: 1 }], 28_000, 'delivery'],
    ];
    return { orders: L.filter(([c]) => chs.includes(c)).map(([channel, m, items, payAmount, service], i) => ({ id: `${date}-${i}`, channel, orderedAt: iso(end - m * 60_000), items, payAmount, service })) };
  },
  async inbox(storeId, q) {
    await sleep(200);
    let items = storeInbox(storeId);
    const todoAll = items.filter((i) => i.reply.status !== 'posted' && i.reply.status !== 'queued');
    const counts = {
      todo: todoAll.length,
      neg: todoAll.filter((i) => i.ai.sentiment === 'neg').length,
      byKind: { review: todoAll.filter((i) => i.kind === 'review').length, comment: todoAll.filter((i) => i.kind === 'comment').length },
      byChannel: todoAll.reduce<Record<string, number>>((m, i) => ((m[i.channel] = (m[i.channel] ?? 0) + 1), m), {}),
    };
    if (q.status === 'todo' || !q.status) items = items.filter((i) => i.reply.status !== 'posted' && i.reply.status !== 'queued');
    if (q.status === 'done') items = items.filter((i) => i.reply.status === 'posted' || i.reply.status === 'queued');
    if (q.kind === 'review' || q.kind === 'comment') items = items.filter((i) => i.kind === q.kind);
    if (q.channel && q.channel !== 'all') items = items.filter((i) => i.channel === q.channel);
    if (q.sentiment && q.sentiment !== 'all') items = items.filter((i) => i.ai.sentiment === q.sentiment);
    if (q.q) items = items.filter((i) => i.body.includes(q.q!) || (i.author ?? '').includes(q.q!));
    items = [...items].sort((a, b) => {
      const pa = a.ai.sentiment === 'neg' && a.reply.status !== 'posted' ? 0 : 1;
      const pb = b.ai.sentiment === 'neg' && b.reply.status !== 'posted' ? 0 : 1;
      return pa - pb || +new Date(b.writtenAt) - +new Date(a.writtenAt);
    });
    return { items: structuredClone(items), counts };
  },
  async reply(itemId, body) {
    await sleep(300);
    const it = inbox.find((i) => i.id === itemId)!;
    it.reply = { status: 'queued', body, at: null, error: null, auto: false };
    setTimeout(() => (it.reply = { ...it.reply, status: 'posted', at: iso(now()) }), it.kind === 'review' ? 4000 : 1500);
    return structuredClone(it);
  },
  async redraft(itemId, hint) {
    await sleep(200);
    const it = inbox.find((i) => i.id === itemId)!;
    it.reply.status = 'drafting';
    return startJob(3500, () => {
      const extra = hint ? ` (${hint.slice(0, 20)} 반영)` : '';
      it.drafts = it.drafts.map((d, k) => (k === 0 ? d.replace(/[.!😊🙌🙏]*$/, '') + ' 다음에도 꼭 들러 주세요!' + extra : d)).reverse();
      it.reply.status = 'ready';
      return it.drafts;
    });
  },
  async bulkReply(storeId, ids) {
    await sleep(500);
    for (const id of ids) {
      const it = inbox.find((i) => i.id === id && i.storeId === storeId);
      if (!it) continue;
      it.reply = { status: 'queued', body: it.drafts[0], at: null, error: null, auto: false };
      setTimeout(() => (it.reply = { ...it.reply, status: 'posted', at: iso(now()) }), 3000 + Math.random() * 3000);
    }
    return { queued: ids.length };
  },
  async upload(file) {
    await sleep(300);
    if (file.type.startsWith('video')) return { url: URL.createObjectURL(file), kind: 'video' };
    return { url: await smallImage(file), kind: 'image' };
  },
  async captions(storeId, v) {
    await sleep(200);
    const s = stores.find((x) => x.id === storeId)!;
    return startJob(4500, () => captionsFor(v.memo, s.name));
  },
  async aiJob<T>(id: string) {
    await sleep(100);
    const j = jobs.get(id);
    if (!j) return { id, status: 'failed', result: null, error: '작업을 찾지 못했어요', ahead: 0 } as AiJobState<T>;
    if (j.status !== 'done' && now() >= j.doneAt) {
      j.result = j.make();
      j.status = 'done';
      j.ahead = 0;
    } else if (j.status === 'queued' && now() >= j.doneAt - 2500) {
      j.status = 'running';
      j.ahead = 0;
    }
    const { id: jid, status, result, error, ahead } = j;
    return { id: jid, status, result: result as T, error, ahead };
  },
  async posts(storeId) {
    await sleep(200);
    return structuredClone(posts.filter((p) => p.storeId === storeId).sort((a, b) => +new Date(b.scheduledAt ?? b.createdAt) - +new Date(a.scheduledAt ?? a.createdAt)));
  },
  async createPost(storeId, v) {
    await sleep(600);
    const p: Post = {
      id: 'p' + uid(),
      storeId,
      ...v,
      templateId: v.templateId ?? null,
      media: v.media.map((m) => ({ url: m.url, kind: m.kind ?? 'image', sourceUrl: m.sourceUrl ?? null, render: 'done' })),
      status: v.scheduledAt ? 'scheduled' : 'publishing',
      targets: v.channels.map((channel) => ({ channel, caption: v.caption, status: 'pending', url: null, error: null })),
      stats: null,
      createdAt: iso(now()),
    };
    posts.push(p);
    if (!v.scheduledAt)
      setTimeout(() => {
        p.status = 'done';
        p.targets.forEach((t) => (t.status = 'done'));
        p.stats = { likes: 0, comments: 0, reach: 0 };
      }, 3000);
    return structuredClone(p);
  },
  async retryPost(id) {
    await sleep(400);
    const p = posts.find((x) => x.id === id)!;
    p.status = 'done';
    p.targets.forEach((t) => Object.assign(t, { status: 'done', error: null }));
    return structuredClone(p);
  },
  async collectNow(storeId) {
    await sleep(800);
    return { connections: conns.filter((c) => c.storeId === storeId && c.status === 'connected').length, comments: 0, queued: 1, errors: [] };
  },
  async relogin(id) {
    await sleep(400);
    const c = conns.find((x) => x.id === id)!;
    Object.assign(c, { status: 'connecting', error: null, challenge: null });
    setTimeout(() => Object.assign(c, { status: 'connected', lastSyncAt: iso(now()) }), 2500);
    return structuredClone(c);
  },
  async deletePost(id) {
    await sleep(200);
    const i = posts.findIndex((p) => p.id === id);
    if (i >= 0) posts.splice(i, 1);
  },
  async connections(storeId) {
    await sleep(200);
    return (['naver', 'ig', 'th', 'bm', 'cpe', 'ygy', 'bdtg', 'ddg', 'pos'] as ChannelKey[]).map((ch) => structuredClone(connOf(storeId, ch)));
  },
  async connect(storeId, channel, v) {
    await sleep(400);
    const c = connOf(storeId, channel);
    Object.assign(c, { status: 'connecting', account: v.username.slice(0, 2) + '***', error: null, challenge: null });
    setTimeout(() => {
      if (c.status !== 'connecting') return;
      c.status = 'challenge';
      c.challenge =
        channel === 'naver'
          ? { type: 'approve', message: '네이버 앱에 로그인 요청 알림이 갔어요. 네이버 앱에서 "승인"을 눌러 주세요.', expiresAt: iso(now() + 4 * 60_000), image: null }
          : { type: 'code', message: '휴대폰으로 받은 인증번호 6자리를 넣어 주세요.', expiresAt: iso(now() + 4 * 60_000), image: null };
      if (channel === 'naver') setTimeout(() => c.status === 'challenge' && Object.assign(c, { status: 'connected', challenge: null, lastSyncAt: iso(now()) }), 6000);
    }, 2500);
    return structuredClone(c);
  },
  async connection(id) {
    await sleep(100);
    return structuredClone(conns.find((c) => c.id === id)!);
  },
  async answerChallenge(id, answer) {
    await sleep(300);
    const c = conns.find((x) => x.id === id)!;
    if (c.challenge?.type === 'code' && !/^\d{6}$/.test(answer)) throw new Error('인증번호 6자리를 확인해 주세요');
    Object.assign(c, { status: 'connecting', challenge: null });
    setTimeout(() => Object.assign(c, { status: 'connected', lastSyncAt: iso(now()) }), 1800);
    return structuredClone(c);
  },
  async disconnect(id) {
    await sleep(300);
    const c = conns.find((x) => x.id === id)!;
    Object.assign(c, { status: 'none', account: null, lastSyncAt: null, challenge: null });
  },
  async oauthStart(channel, storeId) {
    await sleep(1200);
    const c = connOf(storeId, channel);
    Object.assign(c, { status: 'connected', account: channel === 'ig' ? '@ongi.store' : '@ongi.threads', lastSyncAt: iso(now()) });
    return { url: null, connection: structuredClone(c) };
  },
  async subscription() {
    await sleep(150);
    return sub;
  },
  async payments(): Promise<Payment[]> {
    await sleep(150);
    return payments;
  },
  async changePlan(plan, cycle) {
    await sleep(900);
    const paying = plan !== 'free';
    if (paying && (sub.status !== 'active' || cycle !== sub.cycle))
      payments.unshift({ id: 'pay-' + uid(), userId: 'u1', amount: cycle === 'yearly' ? PLANS[plan].yearly : PLANS[plan].monthly, plan, status: 'paid', paidAt: iso(now()), receiptUrl: null });
    sub = { ...sub, plan, cycle, status: paying ? 'active' : 'free', trialEndsAt: null, currentPeriodEnd: paying ? iso(now() + (cycle === 'yearly' ? 365 : 30) * D) : null, cancelAtPeriodEnd: false, card: sub.card ?? { brand: '신한카드', last4: '4821' } };
    return sub;
  },
  async syncBrandpay() {
    await sleep(300);
    return sub;
  },
  async consents() {
    await sleep(120);
    return consents;
  },
  async setConsent(kind: ConsentKind, agreed: boolean) {
    await sleep(300);
    const c = consents.find((x) => x.kind === kind)!;
    Object.assign(c, { agreed, at: iso(now()) });
    return { ...c };
  },
  async deleteAccount() {
    await sleep(600);
  },
  async cancel() {
    await sleep(500);
    sub = { ...sub, cancelAtPeriodEnd: true };
    return sub;
  },
  async resume() {
    await sleep(500);
    sub = { ...sub, cancelAtPeriodEnd: false };
    return sub;
  },
  async logout() {
    await sleep(100);
  },
};

