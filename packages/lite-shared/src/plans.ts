/** 요금제 (docs/PLAN.md 4장, 초안). 금액은 VAT 포함 원 */

export type PlanKey = 'free' | 'basic' | 'pro' | 'plus';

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
    key: 'free', name: '무료', monthly: 0, yearly: 0, stores: 1, extraStore: null,
    aiReplies: 30, aiPosts: 0, sns: false, analysis: 'summary', badReviewAlert: false,
    autoReply: false, delivery: false, sales: 'none',
    tagline: '네이버 리뷰부터 가볍게',
  },
  basic: {
    key: 'basic', name: '베이직', monthly: 9900, yearly: 99000, stores: 1, extraStore: 5000,
    aiReplies: null, aiPosts: 10, sns: true, analysis: 'full', badReviewAlert: true,
    autoReply: false, delivery: false, sales: 'none',
    tagline: '리뷰 답글과 인스타를 한 번에',
  },
  pro: {
    key: 'pro', name: '프로', monthly: 19900, yearly: 199000, stores: 3, extraStore: 5000,
    aiReplies: null, aiPosts: 40, sns: true, analysis: 'full', badReviewAlert: true,
    autoReply: true, delivery: true, sales: 'addon', highlight: true,
    tagline: '자동 답글 · 배달앱까지',
  },
  plus: {
    key: 'plus', name: '프로 플러스', monthly: 29900, yearly: 299000, stores: null, extraStore: null,
    aiReplies: null, aiPosts: null, sns: true, analysis: 'full', badReviewAlert: true,
    autoReply: true, delivery: true, sales: 'included',
    tagline: '여러 매장 · 매출까지 한눈에',
  },
};

export const PLAN_KEYS: PlanKey[] = ['free', 'basic', 'pro', 'plus'];

export const TRIAL_DAYS = 14;
export const TRIAL_PLAN: PlanKey = 'pro';

export function won(n: number): string {
  return n.toLocaleString('ko-KR') + '원';
}
