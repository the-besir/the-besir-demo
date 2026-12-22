/**
 * 약관 · 개인정보 처리방침 · 환불 정책 · 제3자 제공 동의에 들어가는 회사 정보와 업체 목록.
 * null 인 칸은 화면에 노란 빈칸으로 보인다. 출시 전에 모두 채우고 법무 검토를 받는다.
 */

export const LEGAL_VERSION = '2026-12-21';
export const EFFECTIVE = '2026년 12월 21일';

export const COMPANY: Record<'name' | 'ceo' | 'bizNo' | 'mailOrderNo' | 'address' | 'phone' | 'email' | 'privacyOfficer' | 'privacyEmail', string | null> = {
  /** 상호 */
  name: '스펙트럼(spectrum)',
  /** 대표자 */
  ceo: '나규태',
  /** 사업자등록번호 */
  bizNo: '244-20-02381',
  /** 통신판매업 신고번호 */
  mailOrderNo: '2026-다산-0719',
  address: '경기도 남양주시 다산중앙로82번안길 166-46, 2층 207-S37호 (코워크시티)',
  /** 고객센터 전화 */
  phone: '010-9109-2682',
  /** 고객센터 이메일 */
  email: 'spectrum.mesh@gmail.com',
  /** 개인정보 보호책임자 (이름 · 직책) */
  privacyOfficer: '나규태 (대표)',
  privacyEmail: 'spectrum.mesh@gmail.com',
};

export const SERVICE = '더비서 라이트';

/** 처리 위탁 (개인정보 처리방침 5조) */
export const PROCESSORS: { name: string; work: string }[] = [
  { name: '토스페이먼츠㈜', work: '정기결제 · 결제수단(브랜드페이) 등록 · 환불' },
  { name: '㈜클라우드타입 (Cloudtype)', work: '서비스 서버 운영' },
  { name: 'Supabase, Inc.', work: '데이터베이스 보관' },
  { name: 'Vercel Inc.', work: '웹 화면 제공 (접속 처리)' },
  { name: 'Anthropic, PBC', work: '리뷰 · 댓글 분류, 답글 · 게시글 초안 작성 (AI)' },
  { name: 'Apple Inc. · Google LLC', work: '앱 푸시 알림 전송' },
];

/** 국외 이전 (개인정보 처리방침 6조). null = 확인 후 채울 칸 */
export const TRANSFERS: { name: string; country: string | null; items: string; when: string; how: string; keep: string }[] = [
  {
    name: 'Anthropic, PBC (privacy@anthropic.com)',
    country: '미국',
    items: '리뷰 · 댓글 작성자 닉네임과 본문, 별점, 매장 이름 · 업종, 회원이 입력한 게시글 메모 · 말투 예시',
    when: '리뷰 · 댓글을 가져오거나 회원이 AI 작성을 요청할 때마다',
    how: '암호화된 통신망으로 전송',
    keep: 'AI 처리 후 Anthropic 의 데이터 보관 정책에 따름',
  },
  {
    name: 'Supabase, Inc. (privacy@supabase.io)',
    country: null,
    items: '이 방침 1조의 수집 항목 전부',
    when: '서비스 이용 중 계속',
    how: '암호화된 통신망으로 전송 · 보관',
    keep: '회원 탈퇴 또는 위탁 계약 종료 시까지',
  },
  {
    name: 'Vercel Inc. (privacy@vercel.com)',
    country: '미국',
    items: '접속 IP, 기기 · 브라우저 정보, 요청 기록',
    when: '서비스에 접속할 때마다',
    how: '암호화된 통신망으로 전송',
    keep: '접속 처리 후 Vercel 의 보관 정책에 따름',
  },
  {
    name: 'Apple Inc. · Google LLC',
    country: '미국',
    items: '푸시 알림 토큰, 알림 내용',
    when: '알림을 보낼 때마다',
    how: '암호화된 통신망으로 전송',
    keep: '알림 전송 후 각 사 정책에 따름',
  },
];

export const LEGAL_DOCS = [
  { href: '/terms', title: '이용약관' },
  { href: '/privacy', title: '개인정보 처리방침' },
  { href: '/refund', title: '환불 정책' },
  { href: '/third-party', title: '개인정보 제3자 제공 동의' },
] as const;
