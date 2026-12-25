'use client';

/** 더비서 라이트와 더비서의 차이. 같은 순서로 나란히 놓아 줄끼리 견줄 수 있다 */
import { PLANS, won } from '@lite/shared';
import { BrandLogo, cn } from '@lite/ui';
import type { ReactNode } from 'react';
import { Logo } from '@/components/logo';
import { CtaLink } from './cta';
import { FRANCHISE_URL } from './wrap';

const ROWS = ['하는 일', '여기에 더해', '주로 쓰는 곳', '시작하는 법', '요금'] as const;
const LITE = [
  '네이버 · 배달앱 리뷰와 인스타 · 스레드 댓글 답글, 게시글',
  '홀 · 배달 매출, 불만 리뷰 알림, 손님 목소리 분석',
  '휴대폰과 PC, 사장님 혼자서도',
  '가입하고 결제하면 바로',
  `월 ${won(PLANS.plus.monthly)}, 매장 수 제한 없이`,
];
const PRO = [
  '전 매장 리뷰 답글, 매장별 인스타 · 스레드 게시글',
  '전 매장 매출 집계, 발주 자동화, 가맹 관리, 더비서 오피스',
  '본사 PC, 점주는 점주 앱',
  '브랜드에 맞춘 데모를 보고 일부 매장부터',
  '도입 상담에서 안내',
];

function Side({ logo, title, rows, dark, action }: { logo: ReactNode; title: string; rows: string[]; dark?: boolean; action: ReactNode }) {
  return (
    <div className={cn('grid gap-0 rounded-[28px] p-6 sm:p-10 lg:row-span-8 lg:grid-rows-subgrid', dark ? 'dark-ring bg-[#0a0d12] text-white' : 'bg-block text-ink')}>
      <div className="flex h-8 items-center">{logo}</div>
      <h3 className="mt-6 text-2xl sm:text-3xl">{title}</h3>
      <dl className="contents">
        {rows.map((r, i) => (
          <div key={ROWS[i]} className={cn('border-t py-5', i === 0 && 'mt-8', dark ? 'border-white/15' : 'border-line')}>
            <dt className={cn('text-label', dark ? 'text-white/65' : 'text-ink-2')}>{ROWS[i]}</dt>
            <dd className="mt-1 text-base sm:text-lg sm:font-medium">{r}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4">{action}</div>
    </div>
  );
}

export function Compare() {
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:gap-x-5 lg:gap-y-0">
      <Side logo={<Logo size={28} />} title="매장을 직접 운영하는 사장님" rows={LITE} action={<CtaLink href="/login">라이트 시작하기</CtaLink>} />
      <Side
        dark
        logo={<BrandLogo height={28} />}
        title="가맹점을 둔 프랜차이즈 본사"
        rows={PRO}
        action={<a href={FRANCHISE_URL} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center rounded-xl bg-white px-6 text-base text-[#0a0d12] transition-opacity hover:opacity-90">더비서 보러 가기</a>}
      />
    </div>
  );
}
