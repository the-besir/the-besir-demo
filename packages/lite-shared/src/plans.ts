/**
 * 요금제 (docs/PLAN.md 4장). 금액은 VAT 포함 원.
 * 2026-12-22: 무료 · 베이직 · 프로를 없애고 구독 하나(모든 기능). 결제해야 시작한다. 키는 plus 로 둔다(이름은 화면에 '더비서 라이트 구독').
 * free 는 고르는 요금제가 아니라 '아직 결제 전 · 해지 끝남' 상태 (모든 기능 막힘).
 */

export type PlanKey = 'free' | 'plus';

export interface PlanMeta {
  key: PlanKey;
  name: string;
  monthly: number;
  /** 연간 결제 (2개월 할인) */
  yearly: number;
  /** 포함 매장 수 (null = 무제한) */
  stores: number | null;
  /** 매장 추가 요금 (null = 추가 불가) */
  extraStore: number | null;
  /** AI 답글 초안 월 한도 (null = 무제한) */
  aiReplies: number | null;
  /** AI 게시글 월 한도 (0 = 사용 불가, null = 무제한) */
  aiPosts: number | null;
  sns: boolean;
  analysis: 'summary' | 'full';
  badReviewAlert: boolean;
  autoReply: boolean;
  delivery: boolean;
  /** 매출 연동: 포함 / 추가 요금 / 불가 */
  sales: 'included' | 'addon' | 'none';
  /** 수집 주기 (분) */
  highlight?: boolean;
  tagline: string;
}

export const PLANS: Record<PlanKey, PlanMeta> = {
  free: {
    key: 'free', name: '결제 전', monthly: 0, yearly: 0, stores: 0, extraStore: null,
    aiReplies: 0, aiPosts: 0, sns: false, analysis: 'summary', badReviewAlert: false,
    autoReply: false, delivery: false, sales: 'none',
    tagline: '결제하면 바로 시작해요',
  },
  plus: {
    key: 'plus', name: '더비서 라이트 구독', monthly: 69000, yearly: 690000, stores: null, extraStore: null,
    aiReplies: null, aiPosts: null, sns: true, analysis: 'full', badReviewAlert: true,
    autoReply: true, delivery: true, sales: 'included', highlight: true,
    tagline: '모든 기능을 제한 없이',
  },
};

/** 요금제 키 → 정보. 모르는 키(없어진 베이직 · 프로 등)는 결제 전(free)으로 본다. 화면은 PLANS[x] 대신 이걸 쓴다 */
export const planOf = (k: string | null | undefined): PlanMeta => (k && k in PLANS ? PLANS[k as PlanKey] : PLANS.free);

/** 결제해서 고를 수 있는 요금제 */
export const PLAN_KEYS: PlanKey[] = ['plus'];

/** 결제한 요금제로 쓰는 중인지 (결제 전 · 해지 끝남이면 false) */
export const isPaidPlan = (k: string | null | undefined) => !!k && k !== 'free' && k in PLANS;

export function won(n: number): string {
  return n.toLocaleString('ko-KR') + '원';
}
