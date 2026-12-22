'use client';

/**
 * 처음 시작 튜토리얼 (홈). 카드 등록 → 네이버 → 인스타그램 → 스레드 순서로 하나씩.
 * 네 단계를 마치기 전에는 홈 밖 화면을 쓸 수 없다 (app-context 가 홈으로 돌려보낸다).
 * 카드는 등록만 하고 결제는 하지 않는다. 결제는 튜토리얼을 마친 뒤 요금제 화면에서.
 */
import type { SetupChannel, SetupState } from '@lite/shared';
import { Button, Card, ChannelIcon, cn, useToast } from '@lite/ui';
import { Check, CreditCard, Loader2, Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { addPaymentMethod } from '@/lib/brandpay';
import { useBridge } from '@/lib/bridge';
import { invalidate } from '@/lib/query';

type StepKey = 'card' | 'naver' | 'ig' | 'th';
type Status = 'done' | 'now' | 'wait' | 'locked';

const STEPS: { key: StepKey; title: string; sub: string }[] = [
  { key: 'card', title: '카드 등록', sub: '토스 브랜드페이에 카드를 등록해요. 지금은 결제되지 않아요.' },
  { key: 'naver', title: '네이버 스마트플레이스 연결', sub: '관리 중인 매장을 자동으로 불러오고 리뷰를 모아요.' },
  { key: 'ig', title: '인스타그램 연결', sub: '댓글을 모으고 게시글을 올려요. 프로페셔널(비즈니스) 계정이어야 해요.' },
  { key: 'th', title: '스레드 연결', sub: '댓글을 모으고 게시글을 올려요.' },
];

const chDone = (c: SetupChannel) => c === 'connected';

function statusOf(s: SetupState): Record<StepKey, Status> {
  const order: [StepKey, boolean][] = [
    ['card', s.card],
    ['naver', chDone(s.naver)],
    ['ig', chDone(s.ig)],
    ['th', chDone(s.th)],
  ];
  const out = {} as Record<StepKey, Status>;
  let reached = false;
  for (const [k, ok] of order) {
    if (ok) out[k] = 'done';
    else if (!reached) {
      reached = true;
      // 네이버는 맥미니가 로그인하는 동안 '기다리는 중'
      out[k] = k === 'naver' && s.naver === 'connecting' ? 'wait' : 'now';
    } else out[k] = 'locked';
  }
  return out;
}

export function SetupGuide({ setup }: { setup: SetupState }) {
  const { me, storeId, refresh } = useApp();
  const router = useRouter();
  const toast = useToast();
  const bridge = useBridge();
  const [busy, setBusy] = useState<StepKey | null>(null);
  const st = statusOf(setup);
  const doneCount = Object.values(st).filter((v) => v === 'done').length;

  // 네이버 연결은 맥미니가 처리해서 시간이 걸린다. 기다리는 동안 상태를 다시 묻는다
  useEffect(() => {
    if (setup.naver !== 'connecting') return;
    const t = setInterval(() => refresh(), 5000);
    return () => clearInterval(t);
  }, [setup.naver, refresh]);

  async function run(k: StepKey) {
    setBusy(k);
    try {
      if (k === 'card') {
        if (!me) return;
        await addPaymentMethod(me.id);
        const fresh = await api.syncBrandpay();
        if (!fresh.card) throw new Error('카드 등록이 끝나지 않았어요. 다시 시도해 주세요');
        invalidate('subscription');
        refresh();
        toast('카드를 등록했어요', { tone: 'ok' });
      } else if (k === 'naver') {
        router.push(setup.naver === 'action' ? '/settings/connections' : '/onboarding');
      } else {
        if (!storeId) throw new Error('네이버 연결을 먼저 마쳐 주세요');
        const r = await api.oauthStart(k, storeId);
        if (r.url) location.href = r.url;
        else refresh();
      }
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setBusy(null);
    }
  }

  const icon: Record<StepKey, ReactNode> = {
    card: (
      <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
        <CreditCard className="size-5" />
      </span>
    ),
    naver: <ChannelIcon channel="naver" size={40} />,
    ig: <ChannelIcon channel="ig" size={40} />,
    th: <ChannelIcon channel="th" size={40} />,
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 pt-2 lg:mb-7 lg:pt-0">
        <p className="text-sm font-medium text-ink-3">{me?.name ?? '사장'}님, 환영해요</p>
        <h1 className="mt-1 text-[26px] leading-tight font-extrabold tracking-tight lg:text-[28px]">
          시작하려면 <span className="text-brand">4단계</span>만 마쳐 주세요
        </h1>
        <p className="mt-2 text-[14px] text-ink-3">네 단계를 마쳐야 리뷰함 · 댓글함 · 게시글을 쓸 수 있어요. ({doneCount} / 4)</p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(doneCount / 4) * 100}%` }} />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {STEPS.map((s, i) => {
          const v = st[s.key];
          const appCard = s.key === 'card' && bridge?.isApp;
          return (
            <Card key={s.key} className={cn('flex items-center gap-4 p-4 lg:p-5', v === 'now' && 'ring-2 ring-brand', v === 'locked' && 'opacity-55')}>
              <div className="relative shrink-0">
                {icon[s.key]}
                {v === 'done' && (
                  <span className="absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full bg-ok text-white ring-2 ring-card">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-ink-3">{i + 1}단계</p>
                <p className="text-[15px] font-bold">{s.title}</p>
                <p className="mt-0.5 text-[13px] text-ink-3">
                  {v === 'wait'
                    ? '네이버에 로그인하는 중이에요. 1~2분 걸려요.'
                    : s.key === 'naver' && setup.naver === 'action'
                      ? '인증이 더 필요해요. 눌러서 이어서 해 주세요.'
                      : appCard
                        ? '앱에서는 카드를 등록할 수 없어요.'
                        : s.sub}
                </p>
              </div>
              <div className="shrink-0">
                {v === 'done' ? (
                  <span className="text-[13px] font-semibold text-ok">완료</span>
                ) : v === 'locked' ? (
                  <Lock className="size-4 text-ink-3" />
                ) : v === 'wait' ? (
                  <Loader2 className="size-5 animate-spin text-ink-3" />
                ) : appCard ? null : (
                  <Button size="sm" loading={busy === s.key} onClick={() => run(s.key)}>
                    {s.key === 'card' ? '등록하기' : s.key === 'naver' && setup.naver === 'action' ? '이어서 하기' : '연결하기'}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
