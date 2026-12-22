'use client';

import { PLAN_KEYS, PLANS, won, type PlanKey } from '@lite/shared';
import { Badge, Button, Card, Meter, Segmented, Sheet, cn, useToast } from '@lite/ui';
import { Check, CreditCard, Minus } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { addPaymentMethod, brandpayEnabled } from '@/lib/brandpay';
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

export default function PlanPage() {
  const { me, refresh } = useApp();
  const toast = useToast();
  const bridge = useBridge();
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [confirm, setConfirm] = useState<PlanKey | null>(null);
  const [busy, setBusy] = useState(false);
  const subQ = useQuery('subscription', () => api.subscription());
  const sub = subQ.data ?? me?.subscription;
  const pays = useQuery('payments', () => api.payments());

  async function change(plan: PlanKey) {
    setBusy(true);
    try {
      // 유료로 바꾸는데 등록된 카드가 없으면 먼저 토스 브랜드페이로 등록
      if (plan !== 'free' && !sub?.card && brandpayEnabled() && me) {
        await addPaymentMethod(me.id);
        const fresh = await api.subscription();
        if (!fresh.card) throw new Error('카드 등록이 끝나지 않았어요. 다시 시도해 주세요');
      }
      await api.changePlan(plan, cycle);
      invalidate('subscription');
      invalidate('payments');
      refresh();
      setConfirm(null);
      toast(`${PLANS[plan].name} 요금제로 바꿨어요`, { tone: 'ok' });
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setBusy(false);
    }
  }

  if (!sub) return null;
  const cur = PLANS[sub.plan];
  const daysLeft = sub.trialEndsAt ? Math.max(0, Math.ceil((+new Date(sub.trialEndsAt) - Date.now()) / 86_400_000)) : null;
  // 앱 스토어 정책: 앱 안에서는 결제하지 않고 웹으로 보낸다 (docs/PLAN.md 10장)
  const inApp = bridge?.isApp;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="요금제 · 결제" back="/settings" />

      <Card className="mb-6 p-5 lg:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[20px] font-extrabold">{cur.name}</span>
          {sub.status === 'trialing' && <Badge tone="brand">무료 체험 {daysLeft}일 남음</Badge>}
          {sub.status === 'active' && <Badge tone="ok">이용 중</Badge>}
          {sub.status === 'past_due' && <Badge tone="bad">결제 실패</Badge>}
          {sub.cancelAtPeriodEnd && <Badge tone="warn">해지 예약</Badge>}
        </div>
        <p className="mt-1 text-sm text-ink-3">
          {sub.status === 'trialing'
            ? '체험이 끝나면 무료 요금제로 바뀌어요. 자동으로 결제되지 않아요.'
            : sub.currentPeriodEnd
              ? `다음 결제일 ${new Date(sub.currentPeriodEnd).toLocaleDateString('ko-KR')}`
              : ''}
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Usage label="AI 답글" used={sub.usage.aiReplies} max={cur.aiReplies} />
          <Usage label="AI 게시글" used={sub.usage.aiPosts} max={cur.aiPosts} />
          <Usage label="매장" used={sub.usage.stores} max={cur.stores} />
        </div>
        {sub.card && (
          <div className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-sm text-ink-2">
            <CreditCard className="size-4" /> {sub.card.brand} •••• {sub.card.last4}
            {!inApp && (
              <button className="ml-auto text-[13px] font-semibold text-ink-3 hover:text-ink" onClick={async () => (sub.cancelAtPeriodEnd ? await api.resume() : await api.cancel(), invalidate('subscription'), refresh())}>
                {sub.cancelAtPeriodEnd ? '해지 취소' : '구독 해지'}
              </button>
            )}
          </div>
        )}
      </Card>

      {inApp ? (
        <Card className="p-5 text-center">
          <p className="text-[15px] font-bold">요금제 변경은 웹에서 할 수 있어요</p>
          <p className="mt-1 text-sm text-ink-3">PC 나 휴대폰 브라우저에서 같은 계정으로 로그인해 주세요.</p>
          <Button className="mt-4" variant="soft" onClick={() => bridge?.openExternal(`${location.origin}/settings/plan`)}>
            웹에서 열기
          </Button>
        </Card>
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[17px] font-bold">요금제</h2>
            <Segmented size="sm" value={cycle} onChange={setCycle} options={[{ value: 'monthly', label: '월간' }, { value: 'yearly', label: '연간 2개월 무료' }]} />
          </div>
          <div className="scrollbar-none -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
            {PLAN_KEYS.map((k) => {
              const p = PLANS[k];
              const isCur = k === sub.plan && sub.status !== 'trialing';
              const price = cycle === 'yearly' ? Math.round(p.yearly / 12) : p.monthly;
              return (
                <Card key={k} className={cn('relative flex w-[78%] shrink-0 snap-center flex-col p-5 sm:w-[46%] lg:w-auto', p.highlight && 'ring-2 ring-brand')}>
                  {p.highlight && <span className="absolute -top-3 left-5 rounded-full bg-brand px-2.5 py-1 text-xs font-bold text-white">가장 많이 써요</span>}
                  <p className="text-[15px] font-bold">{p.name}</p>
                  <p className="mt-0.5 text-xs text-ink-3">{p.tagline}</p>
                  <p className="mt-4">
                    <span className="text-[28px] font-extrabold tracking-tight">{price === 0 ? '0' : price.toLocaleString('ko-KR')}</span>
                    <span className="text-sm font-semibold text-ink-3">원 / 월</span>
                  </p>
                  <p className="h-4 text-xs text-ink-3">{cycle === 'yearly' && p.yearly > 0 ? `연 ${won(p.yearly)} 결제` : ''}</p>
                  <ul className="mt-4 flex flex-1 flex-col gap-2">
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
                  <Button className="mt-5" block variant={isCur ? 'secondary' : p.highlight ? 'primary' : 'outline'} disabled={isCur} onClick={() => setConfirm(k)}>
                    {isCur ? '지금 요금제' : k === 'free' ? '무료로 바꾸기' : '시작하기'}
                  </Button>
                </Card>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-ink-3">VAT 포함 · 약정 없음 · 언제든 해지할 수 있어요. 해지해도 다음 결제일까지 쓸 수 있어요.</p>

          {!!pays.data?.length && (
            <div className="mt-8">
              <h2 className="mb-3 text-[17px] font-bold">결제 내역</h2>
              <Card className="divide-y divide-line">
                {pays.data.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 px-5 py-3.5 text-sm">
                    <span className="flex-1">{new Date(p.paidAt).toLocaleDateString('ko-KR')} · {PLANS[p.plan].name}</span>
                    <span className="font-semibold tabular">{won(p.amount)}</span>
                    <Badge tone={p.status === 'paid' ? 'ok' : p.status === 'failed' ? 'bad' : 'neutral'}>{p.status === 'paid' ? '결제 완료' : p.status === 'failed' ? '실패' : '환불'}</Badge>
                  </div>
                ))}
              </Card>
            </div>
          )}
        </>
      )}

      <Sheet
        open={!!confirm}
        onClose={() => setConfirm(null)}
        size="sm"
        title={confirm ? `${PLANS[confirm].name} 요금제로 바꿀까요?` : ''}
        footer={
          <Button block size="lg" loading={busy} onClick={() => change(confirm!)}>
            {confirm === 'free' ? '바꾸기' : '토스페이로 결제하기'}
          </Button>
        }
      >
        {confirm && confirm !== 'free' && (
          <div className="text-sm leading-relaxed text-ink-2">
            <p>
              {cycle === 'yearly' ? `연 ${won(PLANS[confirm].yearly)}` : `월 ${won(PLANS[confirm].monthly)}`}을 지금 결제하고, {cycle === 'yearly' ? '1년' : '한 달'}마다 같은 날 결제돼요.
            </p>
            <p className="mt-2 text-ink-3">토스페이먼츠 브랜드페이로 카드 · 계좌를 한 번 등록하면 다음부터는 자동으로 결제돼요.</p>
          </div>
        )}
        {confirm === 'free' && <p className="text-sm text-ink-2">다음 결제일부터 무료 요금제로 바뀌어요. 인스타 · 스레드 연결과 자동 답글이 꺼져요.</p>}
      </Sheet>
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
