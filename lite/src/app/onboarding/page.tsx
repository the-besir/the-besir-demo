'use client';

/**
 * 처음 시작 = 네이버 스마트플레이스 연결. 매장을 따로 등록하지 않는다:
 * 맥미니가 그 네이버 계정으로 로그인해 관리 중인 매장 목록을 읽고, 매장을 만들어 리뷰를 가져온다.
 * ?add=1 이면 다른 네이버 계정의 매장을 더한다.
 */
import type { Connection } from '@lite/shared';
import { Button, ChannelIcon } from '@lite/ui';
import { Bot, ChevronLeft, MessageSquareText, Store as StoreIcon } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useState } from 'react';
import { ConnectSheet } from '@/components/connect-sheet';
import { Logo } from '@/components/logo';
import { api } from '@/lib/api';
import { invalidate } from '@/lib/query';

export default function OnboardingPage() {
  return (
    <Suspense>
      <Onboarding />
    </Suspense>
  );
}

const STEPS = [
  { icon: StoreIcon, title: '매장을 자동으로 불러와요', sub: '스마트플레이스에서 관리 중인 매장이 모두 등록돼요' },
  { icon: MessageSquareText, title: '답글 안 단 리뷰를 모아요', sub: '네이버 방문자 리뷰를 리뷰함에 보여 드려요' },
  { icon: Bot, title: '사장님 말투로 답글을 달아요', sub: '좋은 리뷰는 자동으로, 아쉬운 리뷰는 확인 후 등록해요' },
];

function Onboarding() {
  const router = useRouter();
  const adding = useSearchParams().get('add') === '1';
  const [open, setOpen] = useState(false);
  const [storeId, setStoreId] = useState('');

  const start = useCallback(
    async (v: { username: string; password: string }): Promise<Connection> => {
      const r = await api.naverConnect({ ...v, newStore: adding });
      setStoreId(r.store.id);
      invalidate('stores');
      return r.connection;
    },
    [adding],
  );

  const onConnected = useCallback(() => {
    invalidate('stores');
    invalidate('me');
  }, []);

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-lg flex-col px-5">
      <div className="flex h-14 items-center">
        {adding ? (
          <button onClick={() => router.back()} className="-ml-2 flex size-10 items-center justify-center rounded-full text-ink-2" aria-label="뒤로">
            <ChevronLeft className="size-6" />
          </button>
        ) : (
          <Logo size={24} />
        )}
      </div>

      <div className="flex flex-1 flex-col pt-6">
        <ChannelIcon channel="naver" size={48} />
        <h1 className="mt-5 text-[26px] leading-tight font-extrabold tracking-tight">
          {adding ? '다른 네이버 계정의 매장을' : '네이버 스마트플레이스를'}
          <br />
          연결해 주세요
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-3">스마트플레이스에 로그인하는 네이버 아이디면 돼요. 매장 등록은 따로 하지 않아요.</p>

        <ul className="mt-8 flex flex-col gap-4">
          {STEPS.map(({ icon: Icon, title, sub }) => (
            <li key={title} className="flex gap-3.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Icon className="size-5" />
              </span>
              <span>
                <span className="block text-[15px] font-semibold">{title}</span>
                <span className="block text-[13px] text-ink-3">{sub}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-10 pb-4">
          <Button size="lg" block onClick={() => setOpen(true)}>
            네이버 계정 연결하기
          </Button>
          <p className="mt-3 text-center text-xs leading-relaxed text-ink-3">인스타그램 · 스레드는 매장마다 새 계정을 만든 뒤 설정 › 채널 연결에서 이어요.</p>
        </div>
      </div>

      <ConnectSheet
        storeId={storeId}
        channel="naver"
        open={open}
        onClose={() => {
          setOpen(false);
          // 연결을 시작했으면(임시 매장이 생김) 홈으로. 연결 결과는 홈 · 설정에서 이어 보인다
          if (storeId) router.replace('/');
        }}
        start={start}
        onConnected={onConnected}
      />
    </div>
  );
}
