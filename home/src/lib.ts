/** 안내 화면에서 고르는 세 가지 */
export interface Entry {
  key: 'web' | 'hq' | 'owner';
  title: string;
  who: string;
  desc: string;
  /** 들어가는 주소 */
  href: string;
  /** 데모 화면 안(iframe)에 띄울 실제 앱 주소 */
  src: string;
  points: string[];
}

export const ENTRIES: Entry[] = [
  {
    key: 'web',
    title: '본사 웹',
    who: '본사 직원 · PC',
    desc: '브랜드 대시보드부터 매출 · 발주 · 마케팅 · 회계까지, 본사가 PC 브라우저로 쓰는 콘솔',
    href: '/web',
    src: '/hq',
    points: ['대시보드 · 오늘의 브리핑', '매출 · 발주 · 회계', '마케팅 · 리뷰 답글', 'AI 비서 · AI 본사'],
  },
  {
    key: 'hq',
    title: '본사 앱',
    who: '본사 직원 · 휴대폰',
    desc: '같은 본사 콘솔을 휴대폰 앱 크기로. 아래 탭 메뉴와 휴대폰 레이아웃으로 바뀐 화면',
    href: '/app/hq',
    src: '/hq',
    points: ['아래 탭 메뉴', '깍두기 음성 비서', '알림 · 승인함', '휴대폰용 표 · 카드'],
  },
  {
    key: 'owner',
    title: '점주 웹앱',
    who: '가맹점주 · 휴대폰',
    desc: '가맹점주가 휴대폰으로 쓰는 포털. 발주하고, 현황 · 정산 · 공지를 확인하고, 본사에 요청',
    href: '/app/owner',
    src: '/owner',
    points: ['오후 3시 마감 발주', '발주 · 매출 현황', '정산 · 청구서', '공지 동의 · 서명'],
  },
];

/** 휴대폰 크기 (CSS 픽셀) */
export const DEVICES = [
  { key: 'iphone', label: 'iPhone 16 Pro', w: 402, h: 874, radius: 58, island: true },
  { key: 'galaxy', label: 'Galaxy S24', w: 360, h: 780, radius: 40, island: false },
  { key: 'se', label: 'iPhone SE', w: 375, h: 667, radius: 22, island: false },
] as const;
export type DeviceKey = (typeof DEVICES)[number]['key'];
