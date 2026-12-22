/** 설정 > 약관 및 정책에서 바꾸는 동의 항목 */
export const CONSENTS = {
  thirdParty: { title: '개인정보 제3자 제공 동의', required: true, href: '/third-party' },
  marketing: { title: '마케팅 정보 수신 동의', required: false, href: null },
} as const;

export type ConsentKind = keyof typeof CONSENTS;

export interface ConsentState {
  kind: ConsentKind;
  /** null = 아직 고르지 않음 */
  agreed: boolean | null;
  /** 마지막으로 바꾼 때 */
  at: string | null;
}

/** 동의 문서 시행일. 문서를 바꾸면 app/src/lib/legal.ts 의 LEGAL_VERSION 과 같이 올린다 */
export const CONSENT_VERSION = '2026-12-21';
