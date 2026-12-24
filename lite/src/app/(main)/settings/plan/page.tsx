'use client';

import { PLAN_KEYS, type PlanKey, planOf, PLANS, won } from '@lite/shared';
import { Badge, Button, Card, Meter, cn, Check, ChevronRight, CreditCard, Minus } from '@lite/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { invalidate, useQuery } from '@/lib/query';
import { useBridge } from '@/lib/bridge';

const FEATURES: { label: string; get: (k: PlanKey) => string | boolean }[] = [
  { label: '매장', get: (k) => (PLANS[k].stores == null ? '무제한' : `${PLANS[k].stores}개`) },
  { label: 'AI 답글 초안', get: (k) => (PLANS[k].aiReplies == null ? '무제한' : `월 ${PLANS[k].aiReplies}개`) },
  { label: '인스타 · 스레드', get: (k) => PLANS[k].sns },
  { label: 'AI 게시글', get: (k) => (PLANS[k].aiPosts === 0 ? false : PLANS[k].aiPosts == null ? '무제한' : `월 ${PLANS[k].aiPosts}개`) },
  { label: '불만 리뷰 알림', get: (k) => PLANS[k].badReviewAlert },
  { label: '자동 답글', get: (k) => PLANS[k].autoReply },
  { label: '배달앱 리뷰', get: (k) => PLANS[k].delivery },
  { label: '매출 연동', get: (k) => (PLANS[k].sales === 'included' ? true : PLANS[k].sales === 'addon' ? '+5,000원' : false) },
];

const CYCLES = ['monthly', 'yearly'] as const;

export default function PlanPage() {
  const { me, refresh } = useApp();
  const bridge = useBridge();
  const router = useRouter();
  const subQ = useQuery('subscription', () => api.subscription());
  const sub = subQ.data ?? me?.subscription;

  if (!sub) return null;
  const cur = planOf(sub.plan);
  // 앱 스토어 정책: 앱 안에서는 결제하지 않고 웹으로 보낸다 (docs/PLAN.md 10장)
  const inApp = bridge?.isApp;

  return (
    <div className="max-w-3xl lg:mx-auto">
      <PageHeader title="요금제" back="/settings" />

      <Card first className="lg:mb-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-semibold">{cur.name}</span>
          {sub.status === 'active' && <Badge tone="ok">이용 중</Badge>}
          {sub.status === 'past_due' && <Badge tone="bad">결제 실패</Badge>}
          {sub.cancelAtPeriodEnd && <Badge tone="warn">해지 예약</Badge>}
        </div>
        <p className="mt-1 text-sm text-ink-2">
          {sub.currentPeriodEnd && sub.plan !== 'free'
            ? `${sub.cancelAtPeriodEnd ? '이용 종료일' : '다음 결제일'} ${new Date(sub.currentPeriodEnd).toLocaleDateString('ko-KR')}`
            : '요금제를 결제하면 리뷰 답글 · 게시글 · 채널 연결을 바로 쓸 수 있어요.'}
        </p>
        {sub.plan !== 'free' && <div className="mt-5 grid gap-x-10 gap-y-4 sm:grid-cols-3">
          <Usage label="AI 답글" used={sub.usage.aiReplies} max={cur.aiReplies} />
          <Usage label="AI 게시글" used={sub.usage.aiPosts} max={cur.aiPosts} />
          <Usage label="매장" used={sub.usage.stores} max={cur.stores} />
        </div>}
        {sub.card && (
          <div className="mt-5 flex min-h-11 items-center gap-2 border-t border-line pt-4 text-sm">
            <Link href="/settings/billing" className="flex min-h-11 min-w-0 items-center gap-2">
              <CreditCard className="size-5 shrink-0 text-ink-2" /> {sub.card.brand} •••• {sub.card.last4} <ChevronRight className="size-4 text-ink-2" />
            </Link>
            {!inApp && (
              <Button variant="ghost" size="xs" className="relative -mr-2 ml-auto after:absolute after:-inset-2" onClick={async () => (sub.cancelAtPeriodEnd ? await api.resume() : await api.cancel(), invalidate('subscription'), refresh())}>
                {sub.cancelAtPeriodEnd ? '해지 취소' : '구독 해지'}
              </Button>
            )}
          </div>
        )}
      </Card>

      {inApp ? (
        // 앱 심사(App Store 3.1.1 · Play 결제 정책): 앱 안에서는 바깥 결제로 보내는 버튼 · 링크 · 안내 문구를 두지 않는다
        <Card className="text-center">
          <p className="text-base font-semibold">앱에서는 요금제를 바꿀 수 없어요</p>
        </Card>
      ) : (
        <>
          {PLAN_KEYS.map((k) => {
            const p = PLANS[k];
            return (
              <Card key={k}>
                <h2 className="mb-4 text-lg font-semibold">{sub.plan === 'free' ? '결제하고 시작하기' : '결제 주기'}</h2>
                {/* 월간 · 연간. 좁은 휴대폰에서는 위아래로 (금액이 줄바꿈되지 않게) */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {CYCLES.map((c) => {
                    const yearly = c === 'yearly';
                    const isCur = k === sub.plan && c === sub.cycle;
                    return (
                      <div key={c} className="flex min-w-0 flex-col rounded-2xl bg-block-hi p-5 lg:bg-card">
                        <div className="flex min-h-6 items-center justify-between gap-2">
                          <p className="text-sm font-medium text-ink-2">{yearly ? '연간' : '월간'}</p>
                          {isCur ? <Badge tone="ok">이용 중</Badge> : yearly && <Badge tone="info">2개월 할인</Badge>}
                        </div>
                        <p className="mt-2 whitespace-nowrap">
                          <span className="text-2xl font-semibold tabular">{(yearly ? p.yearly : p.monthly).toLocaleString('ko-KR')}</span>
                          <span className="text-sm font-medium text-ink-2">원 / {yearly ? '년' : '월'}</span>
                        </p>
                        <p className="mt-1 mb-5 text-label text-ink-2">{yearly ? `한 달 ${won(Math.round(p.yearly / 12))} 꼴 · ${won(p.monthly * 12 - p.yearly)} 할인` : '매달 같은 날 결제'}</p>
                        <Button className="mt-auto" block variant={!isCur && yearly ? 'primary' : 'secondary'} disabled={isCur} onClick={() => router.push(`/settings/plan/checkout?plan=${k}&cycle=${c}`)}>
                          {isCur ? '지금 요금제' : sub.plan === 'free' ? '결제하기' : '이걸로 바꾸기'}
                        </Button>
                      </div>
                    );
                  })}
                </div>
                <h3 className="mt-8 text-base font-semibold">구독하면 모두 쓸 수 있어요</h3>
                <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
                  {FEATURES.map((f) => {
                    const v = f.get(k);
                    return (
                      <li key={f.label} className={cn('flex min-h-11 items-center gap-2 border-b border-line text-sm', v === false && 'text-ink-2')}>
                        {v === false ? <Minus className="size-5 shrink-0" /> : <Check className="size-5 shrink-0 text-brand-mark" />}
                        <span className="min-w-0 flex-1">{f.label}</span>
                        {typeof v === 'string' && <span className="font-medium">{v}</span>}
                        {v === false && <span>없음</span>}
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-5 text-xs text-ink-2">부가세 포함 · 약정 없음 · 언제든 해지할 수 있어요. 해지해도 다음 결제일까지 쓸 수 있어요.</p>
              </Card>
            );
          })}
        </>
      )}

    </div>
  );
}

function Usage({ label, used, max }: { label: string; used: number; max: number | null }) {
  return (
    <div>
      <div className="flex justify-between gap-2 text-label [&+*]:mt-2">
        <span className="text-ink-2">{label}</span>
        <span className="font-medium tabular">
          {used.toLocaleString('ko-KR')} / {max == null ? '무제한' : max.toLocaleString('ko-KR')}
        </span>
      </div>
      {max != null && <Meter value={used} max={max} tone={used / max > 0.9 ? 'bad' : used / max > 0.7 ? 'warn' : 'brand'} />}
    </div>
  );
}
