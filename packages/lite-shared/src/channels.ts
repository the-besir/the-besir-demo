/** 연결 채널. 처리 주체(via)는 docs/PLAN.md 7.1 */

export type ChannelKey = 'naver' | 'ig' | 'th' | 'bm' | 'cpe' | 'ygy' | 'bdtg' | 'ddg' | 'pos';

/** 리뷰 · 댓글이 들어오는 채널 (pos 제외) */
export type InboxChannel = Exclude<ChannelKey, 'pos'>;

export interface ChannelMeta {
  key: ChannelKey;
  label: string;
  short: string;
  /** 브랜드 색 (배지 · 아이콘 바탕) */
  color: string;
  /** mac: 맥미니 브라우저, api: 서버 공식 API */
  via: 'mac' | 'api';
  /** 1: 1차, 2: 배달앱 리뷰, 3: 매출 */
  phase: 1 | 2 | 3;
  /** 연결 방식 */
  auth: 'password' | 'oauth';
  /** 답글 길이 */
  reply?: { min: number; max: number };
}

export const CHANNELS: Record<ChannelKey, ChannelMeta> = {
  naver: { key: 'naver', label: '네이버 플레이스', short: '네이버', color: '#03C75A', via: 'mac', phase: 1, auth: 'password', reply: { min: 15, max: 500 } },
  ig: { key: 'ig', label: '인스타그램', short: '인스타', color: '#E1306C', via: 'api', phase: 1, auth: 'oauth', reply: { min: 2, max: 300 } },
  th: { key: 'th', label: '스레드', short: '스레드', color: '#111111', via: 'api', phase: 1, auth: 'oauth', reply: { min: 2, max: 300 } },
  bm: { key: 'bm', label: '배달의민족', short: '배민', color: '#2AC1BC', via: 'mac', phase: 2, auth: 'password', reply: { min: 1, max: 1000 } },
  cpe: { key: 'cpe', label: '쿠팡이츠', short: '쿠팡이츠', color: '#00A5F0', via: 'mac', phase: 2, auth: 'password', reply: { min: 1, max: 1000 } },
  ygy: { key: 'ygy', label: '요기요', short: '요기요', color: '#FA0050', via: 'mac', phase: 2, auth: 'password', reply: { min: 1, max: 1000 } },
  bdtg: { key: 'bdtg', label: '배달특급', short: '배달특급', color: '#5B2EFF', via: 'mac', phase: 2, auth: 'password', reply: { min: 1, max: 1000 } },
  ddg: { key: 'ddg', label: '땡겨요', short: '땡겨요', color: '#FF6B00', via: 'mac', phase: 2, auth: 'password', reply: { min: 1, max: 1000 } },
  pos: { key: 'pos', label: 'POS 매출', short: 'POS', color: '#6366F1', via: 'mac', phase: 3, auth: 'password' },
};

/** 주문 · 매출을 가져올 수 있는 배달앱 (원본 packages/shared 와 같은 목록) */
export const DELIVERY_SALES: ChannelKey[] = ['bm', 'cpe', 'ygy', 'bdtg'];
export const hasDeliverySales = (ch: string) => (DELIVERY_SALES as string[]).includes(ch);

export const CHANNEL_KEYS = Object.keys(CHANNELS) as ChannelKey[];

/** 지금 단계에서 켤 채널 (LITE_PHASE 환경변수와 같은 값) */
export function channelsUpTo(phase: 1 | 2 | 3): ChannelMeta[] {
  return CHANNEL_KEYS.map((k) => CHANNELS[k]).filter((c) => c.phase <= phase);
}
