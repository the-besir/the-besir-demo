'use client';

/**
 * 데모: 토스 브랜드페이 창 대신 잠깐 기다렸다가 테스트 카드를 등록한 것처럼 한다 (lib/demo.ts 의 syncBrandpay 가 카드를 돌려준다).
 * 실제 앱은 the-besir-lite app/src/lib/brandpay.ts.
 */
import { demoRegisterCard } from './demo';

export const brandpayEnabled = async () => true;

export async function addPaymentMethod(_customerKey: string) {
  await new Promise((r) => setTimeout(r, 700));
  demoRegisterCard();
}

export async function openPaymentSettings(_customerKey: string) {
  await new Promise((r) => setTimeout(r, 400));
}
