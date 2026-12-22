'use client';

import { isPaidPlan, type Me, type Store } from '@lite/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { api } from './api';
import { invalidate, useQuery } from './query';

interface AppCtx {
  me: Me | undefined;
  stores: Store[];
  store: Store | undefined;
  storeId: string | null;
  setStoreId: (id: string) => void;
  loading: boolean;
  refresh: () => void;
}

const Ctx = createContext<AppCtx | null>(null);
const KEY = 'lite.store';
/** 튜토리얼 중에도 열 수 있는 화면 (인스타 · 스레드 로그인에서 돌아오는 곳, 네이버 인증 이어 하기) */
const SETUP_OK = ['/settings/connections', '/settings/billing'];
/** 결제 전에도 열 수 있는 화면 */
const UNPAID_OK = ['/settings/plan', '/settings/billing', '/settings/notifications'];

export function AppProvider({ children }: { children: ReactNode }) {
  const me = useQuery('me', () => api.me());
  const stores = useQuery('stores', () => api.stores());
  const [storeId, setId] = useState<string | null>(null);
  const router = useRouter();
  const path = usePathname();

  // 순서: 가입 정보(이름 · 성별 · 연령대 · 연락처) → 처음 시작 튜토리얼(홈: 카드 → 네이버 → 인스타 → 스레드) → 결제(요금제 화면).
  // 튜토리얼 중에는 홈과 그 단계에 필요한 화면만, 결제 전에는 설정 · 요금제 · 결제수단 · 알림만 열린다 (서버도 402 로 막는다)
  useEffect(() => {
    const m = me.data;
    if (!m) return;
    const under = (list: string[]) => list.some((p) => path === p || path.startsWith(p + '/'));
    if (!m.profileComplete) router.replace('/signup');
    else if (m.setup && !m.setup.done) {
      if (path !== '/' && path !== '/settings' && !under(SETUP_OK)) router.replace('/');
    } else if (m.role !== 'OPERATOR' && !isPaidPlan(m.subscription?.plan)) {
      if (path !== '/settings' && !under(UNPAID_OK)) router.replace('/settings/plan');
    }
  }, [me.data, router, path]);

  useEffect(() => {
    const list = stores.data;
    if (!list?.length) return;
    const saved = typeof window !== 'undefined' ? localStorage.getItem(KEY) : null;
    setId((cur) => (cur && list.some((s) => s.id === cur) ? cur : saved && list.some((s) => s.id === saved) ? saved : list[0].id));
  }, [stores.data]);

  const setStoreId = useCallback((id: string) => {
    localStorage.setItem(KEY, id);
    setId(id);
  }, []);

  const value = useMemo<AppCtx>(
    () => ({
      me: me.data,
      stores: stores.data ?? [],
      store: stores.data?.find((s) => s.id === storeId),
      storeId,
      setStoreId,
      loading: me.loading || stores.loading,
      refresh: () => {
        invalidate('me');
        invalidate('stores');
      },
    }),
    [me.data, me.loading, stores.data, stores.loading, storeId, setStoreId],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error('AppProvider 밖에서 useApp');
  return c;
}
