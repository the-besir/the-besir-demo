'use client';

import { planOf, PLANS, won } from '@lite/shared';
import { Badge, Button, Card, useToast } from '@lite/ui';
import { CreditCard, ExternalLink, Plus, Settings2 } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { addPaymentMethod, brandpayEnabled, openPaymentSettings } from '@/lib/brandpay';
import { useBridge } from '@/lib/bridge';
import { invalidate, useQuery } from '@/lib/query';

/**
 * 결제수단 (토스페이먼츠 브랜드페이) · 결제 내역.
 * 등록 · 관리 창은 토스가 띄우고, 창을 닫으면 서버가 브랜드페이에 등록된 수단을 다시 읽는다(syncBrandpay).
 */
export default function BillingPage() {
  const { me, refresh } = useApp();
  const toast = useToast();
  const bridge = useBridge();
  const [busy, setBusy] = useState<'add' | 'manage' | null>(null);
  const subQ = useQuery('subscription', () => api.subscription());
  const sub = subQ.data ?? me?.subscription;
  const pays = useQuery('payments', () => api.payments());
  // 앱 심사(App Store 3.1.1 · Play 결제 정책): 앱 안에서는 결제수단 등록 · 바깥 결제 안내를 하지 않는다
  const inApp = bridge?.isApp;
  const ready = useQuery('brandpay-key', () => brandpayEnabled()).data ?? false;

  async function run(kind: 'add' | 'manage') {
    if (!me) return;
    setBusy(kind);
    try {
      if (kind === 'add') await addPaymentMethod(me.id);
      else await openPaymentSettings(me.id);
    } catch (e) {
      // 창을 그냥 닫아도 오류로 온다. 등록 · 변경이 됐을 수 있으니 아래에서 다시 읽는다
      const msg = (e as Error).message;
      if (msg && !/취소|cancel|close/i.test(msg)) toast(msg, { tone: 'bad' });
    }
    try {
      const fresh = await api.syncBrandpay();
      invalidate('subscription');
      refresh();
      if (kind === 'add' && fresh.card) toast('결제수단을 등록했어요', { tone: 'ok' });
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setBusy(null);
    }
  }

  if (!sub) return null;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="결제수단" sub="토스페이먼츠 브랜드페이로 등록한 카드 · 계좌로 정기결제해요" back="/settings" />

      <Card className="p-5 lg:p-6">
        {sub.card ? (
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
              <CreditCard className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-bold">{sub.card.brand}</p>
              <p className="text-[13px] text-ink-3 tabular">•••• {sub.card.last4}</p>
            </div>
            {sub.status === 'past_due' ? <Badge tone="bad">결제 실패</Badge> : <Badge tone="ok">사용 중</Badge>}
          </div>
        ) : (
          <div>
            <p className="text-[16px] font-bold">등록된 결제수단이 없어요</p>
            <p className="mt-1 text-sm text-ink-3">유료 요금제를 고르면 결제수단을 등록하고 바로 결제해요.</p>
          </div>
        )}

        {sub.status === 'past_due' && (
          <p className="mt-4 rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">지난 결제가 실패했어요. 결제수단을 바꾸면 바로 다시 결제해요.</p>
        )}

        {inApp ? null : !ready ? (
          <p className="mt-5 border-t border-line pt-4 text-sm text-ink-3">결제 준비 중이에요. 잠시 후 다시 들러 주세요.</p>
        ) : (
          <div className="mt-5 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row">
            {sub.card ? (
              <Button variant="secondary" className="flex-1" loading={busy === 'manage'} disabled={!!busy} onClick={() => run('manage')}>
                <Settings2 className="size-4" /> 결제수단 바꾸기 · 관리
              </Button>
            ) : (
              <Button className="flex-1" loading={busy === 'add'} disabled={!!busy} onClick={() => run('add')}>
                <Plus className="size-4" /> 결제수단 등록
              </Button>
            )}
            {sub.card && (
              <Button variant="outline" className="flex-1" loading={busy === 'add'} disabled={!!busy} onClick={() => run('add')}>
                <Plus className="size-4" /> 새 카드 · 계좌 추가
              </Button>
            )}
          </div>
        )}
        {!inApp && ready && (
          <p className="mt-3 text-xs leading-relaxed text-ink-3">
            결제 관리에서 기본 결제수단 바꾸기 · 지우기, 결제 비밀번호 바꾸기, 브랜드페이 탈퇴를 할 수 있어요. 결제수단을 모두 지우면 다음 정기결제가 실패해요.
          </p>
        )}
      </Card>

      <h2 className="mt-8 mb-3 text-[17px] font-bold">결제 내역</h2>
      {pays.data?.length ? (
        <Card className="divide-y divide-line">
          {pays.data.map((p) => (
            <div key={p.id} className="flex items-center gap-3 px-5 py-3.5 text-sm">
              <span className="min-w-0 flex-1 truncate">
                {new Date(p.paidAt).toLocaleDateString('ko-KR')} · {planOf(p.plan).name}
              </span>
              <span className="font-semibold tabular">{won(p.amount)}</span>
              <Badge tone={p.status === 'paid' ? 'ok' : p.status === 'failed' ? 'bad' : 'neutral'}>
                {p.status === 'paid' ? '결제 완료' : p.status === 'failed' ? '실패' : '환불'}
              </Badge>
              {p.receiptUrl && !inApp && (
                <a href={p.receiptUrl} target="_blank" rel="noreferrer" className="text-ink-3 hover:text-ink" aria-label="영수증">
                  <ExternalLink className="size-4" />
                </a>
              )}
            </div>
          ))}
        </Card>
      ) : (
        <Card className="p-5 text-sm text-ink-3">아직 결제 내역이 없어요.</Card>
      )}
    </div>
  );
}
