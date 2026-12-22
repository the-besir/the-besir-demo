'use client';

import type { Me, Store } from '@lite/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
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

export function AppProvider({ children }: { children: ReactNode }) {
  const me = useQuery('me', () => api.me());
  const stores = useQuery('stores', () => api.stores());
  const [storeId, setId] = useState<string | null>(null);
  const router = useRouter();

  // 가입 정보(이름 · 성별 · 연령대 · 연락처)가 빠졌으면 그것부터, 매장이 없으면 네이버 연결부터
  useEffect(() => {
    if (me.data && !me.data.profileComplete) router.replace('/signup');
    else if (stores.data && stores.data.length === 0) router.replace('/onboarding');
  }, [me.data, stores.data, router]);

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
