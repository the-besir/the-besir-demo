/** 안내 화면에서 고르는 화면 (프랜차이즈 ERP 셋 + 더비서 라이트 셋 + 엘케이빌더 둘) */
export interface Entry {
  key: 'web' | 'hq' | 'owner' | 'lite-intro' | 'lite-web' | 'lite' | 'lk-web' | 'lk';
  /** erp: 안성깍두기 프랜차이즈 버전, lite: 개인 매장 사장님용 더비서 라이트, lk: 인테리어 회사 엘케이빌더 버전 */
  product: 'erp' | 'lite' | 'lk';
  /** PC 화면이면 true (아니면 휴대폰 프레임) */
  pc: boolean;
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
    product: 'erp',
    pc: true,
    title: '본사 웹',
    who: '본사 직원 · PC',
    desc: '브랜드 대시보드부터 매출 · 발주 · 마케팅 · 회계까지, 본사가 PC 브라우저로 쓰는 콘솔',
    href: '/web',
    src: '/hq',
    points: ['대시보드 · 오늘의 브리핑', '매출 · 발주 · 회계', '마케팅 · 리뷰 답글', 'AI 비서 · AI 본사'],
  },
  {
    key: 'hq',
    product: 'erp',
    pc: false,
    title: '본사 앱',
    who: '본사 직원 · 휴대폰',
    desc: '같은 본사 콘솔을 휴대폰 앱 크기로. 아래 탭 메뉴와 휴대폰 레이아웃으로 바뀐 화면',
    href: '/app/hq',
    src: '/hq',
    points: ['아래 탭 메뉴', '깍두기 음성 비서', '알림 · 승인함', '휴대폰용 표 · 카드'],
  },
  {
    key: 'owner',
    product: 'erp',
    pc: false,
    title: '점주 웹앱',
    who: '가맹점주 · 휴대폰',
    desc: '가맹점주가 휴대폰으로 쓰는 포털. 발주하고, 현황 · 정산 · 공지를 확인하고, 본사에 요청',
    href: '/app/owner',
    src: '/owner',
    points: ['오후 3시 마감 발주', '발주 · 매출 현황', '정산 · 청구서', '공지 동의 · 서명'],
  },
  {
    key: 'lite-intro',
    product: 'lite',
    pc: true,
    title: '라이트 랜딩페이지',
    who: '처음 온 사장님 · PC',
    desc: '더비서 라이트가 어떤 서비스인지 알려 주는 소개 페이지. 요금을 보고 가입까지 이어지는 화면',
    href: '/web/lite-intro',
    src: '/lite/intro',
    points: ['움직이는 제품 화면', '더비서와 차이점', '월 · 연간 요금', '가입으로 이어지기'],
  },
  {
    key: 'lite-web',
    product: 'lite',
    pc: true,
    title: '라이트 웹',
    who: '개인 매장 사장님 · PC',
    desc: '네이버 · 배달앱 리뷰와 인스타 · 스레드 댓글을 한곳에서. 더비서가 답글 초안을 쓰고 사장님은 확인만 하는 화면 (PC)',
    href: '/web/lite',
    src: '/lite',
    points: ['리뷰함 · 댓글함', '답글 초안 · 자동 답글', '인스타 · 스레드 게시글 만들기', '홀 · 배달 매출 · 리뷰 분석'],
  },
  {
    key: 'lite',
    product: 'lite',
    pc: false,
    title: '라이트 앱',
    who: '개인 매장 사장님 · 휴대폰',
    desc: '같은 더비서 라이트를 휴대폰 앱 크기로. 아래 탭 메뉴로 리뷰 답글 · 게시글을 바로',
    href: '/app/lite',
    src: '/lite',
    points: ['아래 탭 메뉴', '먼저 답할 리뷰', '사진 한 장으로 게시글', '말투 · 알림 설정'],
  },
  {
    key: 'lk-web',
    product: 'lk',
    pc: true,
    title: '엘케이빌더 웹',
    who: '인테리어 회사 직원 · PC',
    desc: '상담부터 견적 · 공정 · 지출 · 정산까지, 인테리어 회사가 PC 브라우저로 쓰는 콘솔',
    href: '/web/lk',
    src: '/lk',
    points: ['공정 달력 · 할 일', '견적 · 계약 · 정산', '지출 · 발주 관리', '고객 페이지 · 인쇄 문서'],
  },
  {
    key: 'lk',
    product: 'lk',
    pc: false,
    title: '엘케이빌더 앱',
    who: '인테리어 회사 직원 · 휴대폰',
    desc: '같은 엘케이빌더 콘솔을 휴대폰 앱 크기로. 현장에서 일정 · 채팅 · 현장일지를 바로',
    href: '/app/lk',
    src: '/lk',
    points: ['아래 탭 메뉴', '오늘 현장 · 할 일', '현장 채팅', '현장일지 · 지출 등록'],
  },
];

/** 휴대폰 크기 (CSS 픽셀) */
export const DEVICES = [
  { key: 'iphone', label: 'iPhone 16 Pro', w: 402, h: 874, radius: 58, island: true },
  { key: 'galaxy', label: 'Galaxy S24', w: 360, h: 780, radius: 40, island: false },
  { key: 'se', label: 'iPhone SE', w: 375, h: 667, radius: 22, island: false },
] as const;
export type DeviceKey = (typeof DEVICES)[number]['key'];
