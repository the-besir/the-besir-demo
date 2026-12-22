'use client';

import { PLAN_KEYS, type PlanKey, planOf, PLANS, won } from '@lite/shared';
import { Badge, Button, Card, Meter, cn } from '@lite/ui';
import { Check, ChevronRight, CreditCard, Minus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PlanArt } from '@/components/plan-art';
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
    <div className="mx-auto max-w-5xl">
      <PageHeader title="요금제" back="/settings" />

      <Card className="mb-6 p-5 lg:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[20px] font-extrabold">{cur.name}</span>
          {sub.status === 'active' && <Badge tone="ok">이용 중</Badge>}
          {sub.status === 'past_due' && <Badge tone="bad">결제 실패</Badge>}
          {sub.cancelAtPeriodEnd && <Badge tone="warn">해지 예약</Badge>}
        </div>
        <p className="mt-1 text-sm text-ink-3">
          {sub.currentPeriodEnd && sub.plan !== 'free'
            ? `${sub.cancelAtPeriodEnd ? '이용 종료일' : '다음 결제일'} ${new Date(sub.currentPeriodEnd).toLocaleDateString('ko-KR')}`
            : '요금제를 결제하면 리뷰 답글 · 게시글 · 채널 연결을 바로 쓸 수 있어요.'}
        </p>
        {sub.plan !== 'free' && <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Usage label="AI 답글" used={sub.usage.aiReplies} max={cur.aiReplies} />
          <Usage label="AI 게시글" used={sub.usage.aiPosts} max={cur.aiPosts} />
          <Usage label="매장" used={sub.usage.stores} max={cur.stores} />
        </div>}
        {sub.card && (
          <div className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-sm text-ink-2">
            <Link href="/settings/billing" className="flex items-center gap-2 hover:text-ink">
              <CreditCard className="size-4" /> {sub.card.brand} •••• {sub.card.last4} <ChevronRight className="size-4 text-ink-3" />
            </Link>
            {!inApp && (
              <button className="ml-auto text-[13px] font-semibold text-ink-3 hover:text-ink" onClick={async () => (sub.cancelAtPeriodEnd ? await api.resume() : await api.cancel(), invalidate('subscription'), refresh())}>
                {sub.cancelAtPeriodEnd ? '해지 취소' : '구독 해지'}
              </button>
            )}
          </div>
        )}
      </Card>

      {inApp ? (
        // 앱 심사(App Store 3.1.1 · Play 결제 정책): 앱 안에서는 바깥 결제로 보내는 버튼 · 링크 · 안내 문구를 두지 않는다
        <Card className="p-5 text-center">
          <p className="text-[15px] font-bold">앱에서는 요금제를 바꿀 수 없어요</p>
        </Card>
      ) : (
        <>
          <h2 className="mb-4 text-[17px] font-bold">{sub.plan === 'free' ? '결제하고 시작하기' : '요금제'}</h2>
          {PLAN_KEYS.map((k) => {
            const p = PLANS[k];
            return (
              <div key={k}>
                {/* 월간 · 연간을 좌우로 나란히 */}
                <div className="grid grid-cols-2 gap-3">
                  {CYCLES.map((c) => {
                    const yearly = c === 'yearly';
                    const isCur = k === sub.plan && c === sub.cycle;
                    return (
                      <Card key={c} className={cn('relative flex flex-col p-4 lg:p-5', yearly && 'ring-2 ring-brand')}>
                        {yearly && <span className="absolute -top-3 left-4 rounded-full bg-brand px-2.5 py-1 text-xs font-bold text-white">2개월 할인</span>}
                        <p className="text-[13px] font-semibold text-ink-3">{yearly ? '연간' : '월간'}</p>
                        <p className="mt-3">
                          <span className="text-[24px] font-extrabold tracking-tight lg:text-[28px]">{(yearly ? p.yearly : p.monthly).toLocaleString('ko-KR')}</span>
                          <span className="text-sm font-semibold text-ink-3">원 / {yearly ? '년' : '월'}</span>
                        </p>
                        <p className="mt-0.5 min-h-8 text-xs text-ink-3">
                          {yearly ? `월 ${won(Math.round(p.yearly / 12))} 꼴 · ${won(p.monthly * 12 - p.yearly)} 할인` : '매달 같은 날 결제'}
                        </p>
                        <Button className="mt-4" block variant={isCur ? 'secondary' : yearly ? 'primary' : 'outline'} disabled={isCur} onClick={() => router.push(`/settings/plan/checkout?plan=${k}&cycle=${c}`)}>
                          {isCur ? '지금 요금제' : sub.plan === 'free' ? '결제하기' : '이걸로 바꾸기'}
                        </Button>
                      </Card>
                    );
                  })}
                </div>
                <Card className="mt-3 p-5">
                  <div className="flex items-center gap-3">
                    <PlanArt plan={k} className="size-12 shrink-0" />
                    <div>
                      <p className="text-[15px] font-bold">구독하면 모두 쓸 수 있어요</p>
                      <p className="text-xs text-ink-3">{p.tagline}</p>
                    </div>
                  </div>
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {FEATURES.map((f) => {
                      const v = f.get(k);
                      return (
                        <li key={f.label} className={cn('flex items-center gap-2 text-[13px]', v === false ? 'text-ink-3' : 'text-ink-2')}>
                          {v === false ? <Minus className="size-4 shrink-0" /> : <Check className="size-4 shrink-0 text-brand" strokeWidth={2.5} />}
                          <span className="flex-1">{f.label}</span>
                          {typeof v === 'string' && <span className="font-semibold text-ink">{v}</span>}
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              </div>
            );
          })}
          <p className="mt-3 text-xs text-ink-3">VAT 포함 · 약정 없음 · 언제든 해지할 수 있어요. 해지해도 다음 결제일까지 쓸 수 있어요.</p>

        </>
      )}

    </div>
  );
}

function Usage({ label, used, max }: { label: string; used: number; max: number | null }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-[13px]">
        <span className="font-semibold text-ink-2">{label}</span>
        <span className="text-ink-3 tabular">
          {used.toLocaleString('ko-KR')} / {max == null ? '무제한' : max.toLocaleString('ko-KR')}
        </span>
      </div>
      <Meter value={max == null ? 0 : used} max={max ?? 1} tone={max != null && used / max > 0.9 ? 'bad' : max != null && used / max > 0.7 ? 'warn' : 'brand'} />
    </div>
  );
}
