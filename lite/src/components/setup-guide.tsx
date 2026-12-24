'use client';

/**
 * 처음 시작 튜토리얼 (홈). 카드 등록 → 네이버 → 인스타그램 → 스레드 순서로 하나씩.
 * 네 단계를 마치기 전에는 홈 밖 화면을 쓸 수 없다 (app-context 가 홈으로 돌려보낸다).
 * 카드는 등록만 하고 결제는 하지 않는다. 결제는 튜토리얼을 마친 뒤 요금제 화면에서.
 */
import type { SetupChannel, SetupState } from '@lite/shared';
import { Badge, Meter, Button, ChannelIcon, cn, useToast, CreditCard, Loader, Lock } from '@lite/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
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

  return (
    <div className="max-w-2xl lg:mx-auto">
      <div className="mb-5 pt-2 lg:mb-8 lg:pt-0">
        <p className="text-sm text-ink-2">{me?.name ?? '사장'}님, 환영해요</p>
        <h1 className="mt-1 text-2xl font-semibold lg:text-3xl">시작하려면 4단계만 마쳐 주세요</h1>
        <p className="mt-2 text-sm text-ink-2">모두 마치면 리뷰함 · 댓글함 · 게시글을 쓸 수 있어요.</p>
        <div className="mt-5 flex items-center gap-3">
          <Meter value={doneCount} max={4} className="flex-1" />
          <span className="text-label font-medium tabular">{doneCount} / 4</span>
        </div>
      </div>

      <ol className="flex flex-col gap-2 lg:gap-3">
        {STEPS.map((s, i) => {
          const v = st[s.key];
          const appCard = s.key === 'card' && bridge?.isApp;
          const now = v === 'now' || v === 'wait';
          return (
            <li key={s.key} className={cn('rounded-2xl p-4 lg:p-5', now ? 'bg-card ring-2 ring-brand-mark ring-inset' : 'bg-block')}>
              <div className="flex items-start gap-3">
                {s.key === 'card' ? (
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                    <CreditCard className="size-5" />
                  </span>
                ) : (
                  <ChannelIcon channel={s.key} size={40} />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-ink-2">{i + 1}단계</p>
                  <p className={cn('text-base font-semibold', v === 'locked' && 'text-ink-2')}>{s.title}</p>
                  <p className="mt-1 text-sm text-ink-2">
                    {v === 'wait'
                      ? '네이버에 로그인하는 중이에요. 1~2분 걸려요.'
                      : s.key === 'naver' && setup.naver === 'action'
                        ? '인증이 더 필요해요. 눌러서 이어서 해 주세요.'
                        : appCard
                          ? '앱에서는 카드를 등록할 수 없어요.'
                          : s.sub}
                  </p>
                </div>
                {v === 'done' ? (
                  <Badge tone="ok" dot>
                    완료
                  </Badge>
                ) : v === 'locked' ? (
                  <Lock className="size-5 shrink-0 text-ink-3" aria-label="앞 단계를 먼저 해 주세요" />
                ) : v === 'wait' ? (
                  <Loader className="size-5 shrink-0 animate-spin text-ink-2" />
                ) : null}
              </div>
              {v === 'now' && !appCard && (
                <Button block className="mt-4" loading={busy === s.key} onClick={() => run(s.key)}>
                  {s.key === 'card' ? '카드 등록하기' : s.key === 'naver' && setup.naver === 'action' ? '이어서 하기' : '연결하기'}
                </Button>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
