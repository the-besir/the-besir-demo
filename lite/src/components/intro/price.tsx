'use client';

import { PLANS, won } from '@lite/shared';
import { Check, Segmented } from '@lite/ui';
import { useState } from 'react';
import { CtaLink } from './cta';

const P = PLANS.plus;
const ALL = ['매장 수 제한 없이', '답글 제한 없이', '게시글 제한 없이', '네이버 · 배달앱 리뷰 답글', '좋은 리뷰 자동 답글', '홀 · 배달 매출 모아 보기', '인스타 · 스레드 연결', '불만 리뷰 바로 알림', '손님 목소리 분석', '월요일 주간 리포트'];

export function Price() {
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly');
  const year = cycle === 'yearly';
  return (
    <div className="grid gap-10 rounded-[28px] bg-block p-6 sm:p-10 lg:grid-cols-2 lg:gap-16 lg:p-14">
      <div className="flex flex-col items-start">
        <Segmented value={cycle} onChange={setCycle} options={[{ value: 'monthly', label: '월간' }, { value: 'yearly', label: '연간 · 2개월 할인' }]} />
        <p className="mt-8 flex items-baseline gap-1 whitespace-nowrap">
          <span className="in-h1 tabular">{(year ? P.yearly : P.monthly).toLocaleString('ko-KR')}</span>
          <span className="text-lg text-ink-2">원 / {year ? '년' : '월'}</span>
        </p>
        <p className="mt-2 text-base font-normal text-ink-2">{year ? `한 달 ${won(Math.round(P.yearly / 12))} 꼴이에요. ${won(P.monthly * 12 - P.yearly)}을 아껴요.` : '매달 같은 날 결제돼요.'}</p>
        <CtaLink href="/login" className="mt-8">시작하기</CtaLink>
        <p className="mt-4 text-label font-normal text-ink-2">부가세 포함 · 약정 없음 · 언제든 해지</p>
      </div>
      <ul className="grid content-start gap-x-8 sm:grid-cols-2">
        {ALL.map((t) => (
          <li key={t} className="flex min-h-12 items-center gap-2 border-b border-line text-base"><Check className="size-5 shrink-0 text-brand-mark" /> {t}</li>
        ))}
      </ul>
    </div>
  );
}
