'use client';

/**
 * 주문서: 고른 요금제 · 결제 주기 · 금액을 확인하고 브랜드페이로 결제.
 * 결제수단이 없으면 브랜드페이 등록 창을 먼저 띄운다 (토스 심사 화면 5~8 단계).
 */
import { PLAN_KEYS, PLANS, won, type PlanKey } from '@lite/shared';
import { Button, Card, Segmented, cn, useToast } from '@lite/ui';
import { Check, CreditCard } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { PlanArt } from '@/components/plan-art';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { addPaymentMethod, brandpayEnabled } from '@/lib/brandpay';
import { useBridge } from '@/lib/bridge';
import { invalidate, useQuery } from '@/lib/query';

export default function CheckoutPage() {
  return (
    <Suspense>
      <Checkout />
    </Suspense>
  );
}

function Checkout() {
  const sp = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const bridge = useBridge();
  const { me, refresh } = useApp();
  const subQ = useQuery('subscription', () => api.subscription());
  const sub = subQ.data ?? me?.subscription;
  const q = sp.get('plan') as PlanKey | null;
  const plan: PlanKey = q && PLAN_KEYS.includes(q) ? q : PLAN_KEYS[0];
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>(sp.get('cycle') === 'yearly' ? 'yearly' : 'monthly');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);

  const p = PLANS[plan];
  const price = cycle === 'yearly' ? p.yearly : p.monthly;
  const list = cycle === 'yearly' ? p.monthly * 12 : p.monthly;
  const discount = list - price;
  const period = cycle === 'yearly' ? '1년' : '1개월';

  async function pay() {
    setBusy(true);
    try {
      if (!sub?.card) {
        if (!(await brandpayEnabled()) || !me) throw new Error('결제 준비 중이에요. 잠시 후 다시 시도해 주세요');
        await addPaymentMethod(me.id);
        const fresh = await api.syncBrandpay();
        if (!fresh.card) throw new Error('결제수단 등록이 끝나지 않았어요. 다시 시도해 주세요');
      }
      await api.changePlan(plan, cycle);
      invalidate('subscription');
      invalidate('payments');
      refresh();
      toast(`결제가 끝났어요`, { tone: 'ok' });
      router.replace('/settings/plan');
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setBusy(false);
    }
  }

  if (bridge?.isApp)
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="주문서" back="/settings/plan" />
        <Card className="p-5 text-center">
          <p className="text-[15px] font-bold">앱에서는 요금제를 바꿀 수 없어요</p>
        </Card>
      </div>
    );

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="주문서" back="/settings/plan" />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <h2 className="text-[15px] font-bold">주문 상품</h2>
            <div className="mt-4 flex gap-4">
              <PlanArt plan={plan} className="size-20 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] text-ink-3">더비서 라이트 구독</p>
                <p className="text-[17px] font-bold">{cycle === 'yearly' ? '연간' : '월간'} 구독</p>
                <p className="mt-0.5 text-[13px] text-ink-3">{p.tagline}</p>
                <p className="mt-2 text-[15px] font-bold tabular">{won(price)}</p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
              <span className="text-[13px] font-semibold text-ink-2">결제 주기</span>
              <Segmented size="sm" value={cycle} onChange={setCycle} options={[{ value: 'monthly', label: '월간' }, { value: 'yearly', label: '연간 2개월 무료' }]} />
            </div>
            <ul className="mt-4 flex flex-col gap-1.5 rounded-xl bg-muted px-4 py-3 text-[13px] text-ink-2">
              <li>· 이용 기간: 결제한 날부터 {period} (같은 날 {cycle === 'yearly' ? '매년' : '매달'} 자동결제)</li>
              <li>· 결제 즉시 유료 기능을 쓸 수 있어요. 실물 배송은 없어요.</li>
              <li>· 언제든 해지할 수 있고, 해지해도 결제한 기간이 끝날 때까지 쓸 수 있어요.</li>
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="text-[15px] font-bold">주문자 정보</h2>
            <dl className="mt-3 grid grid-cols-[80px_1fr] gap-y-1.5 text-[14px]">
              <dt className="text-ink-3">이름</dt>
              <dd>{me?.name}</dd>
              <dt className="text-ink-3">이메일</dt>
              <dd className="truncate">{me?.email ?? '-'}</dd>
            </dl>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <h2 className="text-[15px] font-bold">결제 금액</h2>
            <dl className="mt-3 flex flex-col gap-2 text-[14px]">
              <div className="flex justify-between">
                <dt className="text-ink-3">상품 금액</dt>
                <dd className="tabular">{won(list)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-3">할인</dt>
                <dd className="tabular">{discount ? `−${won(discount)}` : '0원'}</dd>
              </div>
              <div className="mt-1 flex justify-between border-t border-line pt-3 text-[16px] font-extrabold">
                <dt>총 결제 금액</dt>
                <dd className="text-brand tabular">{won(price)}</dd>
              </div>
            </dl>
            <p className="mt-1 text-right text-xs text-ink-3">VAT 포함</p>
          </Card>

          <Card className="p-5">
            <h2 className="text-[15px] font-bold">결제수단</h2>
            <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-xl border-2 border-brand bg-brand/5 px-4 py-3">
              <input type="radio" name="method" checked readOnly className="size-4 accent-[var(--color-brand,#5b55e8)]" />
              <span className="flex-1">
                <span className="block text-[14px] font-bold">토스페이먼츠 브랜드페이</span>
                <span className="block text-[12px] text-ink-3">{sub?.card ? `${sub.card.brand} •••• ${sub.card.last4}` : '카드 · 계좌를 한 번 등록하면 다음부터 자동결제'}</span>
              </span>
              <CreditCard className="size-5 text-brand" />
            </label>
          </Card>

          <Card className="p-5">
            <button type="button" onClick={() => setAgree((v) => !v)} className="flex w-full items-start gap-2.5 text-left">
              <span className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border', agree ? 'border-brand bg-brand text-white' : 'border-line-strong')}>
                {agree && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              <span className="text-[14px] font-semibold">주문 내용과 구매 조건을 확인했으며, 결제 진행에 동의합니다. (필수)</span>
            </button>
            <p className="mt-2 pl-7 text-[12px] leading-relaxed text-ink-3">
              <Link href="/terms" className="underline">이용약관</Link> · <Link href="/refund" className="underline">환불 정책</Link> · 정기결제(자동결제)에 동의하게 돼요.
            </p>
            <Button className="mt-4" block size="lg" disabled={!agree || !sub} loading={busy} onClick={pay}>
              {won(price)} 결제하기
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
