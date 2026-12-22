'use client';

/**
 * 아주 작은 데이터 캐시 (SWR 비슷하게). 키 단위로 결과를 기억하고, invalidate(접두어)로 다시 읽는다.
 */
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';

type Entry = { data?: unknown; error?: Error; loading: boolean; at: number; promise?: Promise<unknown> };

const cache = new Map<string, Entry>();
/** 지금 화면에 떠 있는 쿼리의 읽기 함수 */
const fetchers = new Map<string, () => Promise<unknown>>();
const subs = new Set<() => void>();
let version = 0;

function emit() {
  version++;
  subs.forEach((f) => f());
}

function load(key: string, fn: () => Promise<unknown>, force = false) {
  const cur = cache.get(key);
  if (cur?.promise && !force) return cur.promise;
  const promise = fn()
    .then((data) => {
      cache.set(key, { data, loading: false, at: Date.now() });
      emit();
      return data;
    })
    .catch((error: Error) => {
      cache.set(key, { ...cache.get(key), error, loading: false, at: Date.now(), promise: undefined });
      emit();
    });
  cache.set(key, { ...cur, loading: true, at: cur?.at ?? 0, promise });
  emit();
  return promise;
}

export function useQuery<T>(key: string | null, fn: () => Promise<T>, opts?: { refreshMs?: number }) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => version,
    () => version,
  );
  useEffect(() => {
    if (!key) return;
    const f = () => fnRef.current();
    fetchers.set(key, f);
    const e = cache.get(key);
    if (!e || (!e.loading && Date.now() - e.at > 15_000)) void load(key, f);
    return () => {
      if (fetchers.get(key) === f) fetchers.delete(key);
    };
  }, [key]);
  useEffect(() => {
    if (!key || !opts?.refreshMs) return;
    const t = setInterval(() => void load(key, () => fnRef.current(), true), opts.refreshMs);
    return () => clearInterval(t);
  }, [key, opts?.refreshMs]);
  const e = key ? cache.get(key) : undefined;
  const reload = useCallback(() => (key ? load(key, () => fnRef.current(), true) : undefined), [key]);
  return {
    data: e?.data as T | undefined,
    error: e?.error,
    loading: !!key && (!e || (e.loading && e.data === undefined)),
    refreshing: !!e?.loading,
    reload,
  };
}

/** 키가 prefix 로 시작하는 캐시를 무효로 하고, 화면에 떠 있는 것은 바로 다시 읽는다 */
export function invalidate(prefix: string) {
  for (const [k, e] of cache) {
    if (!k.startsWith(prefix)) continue;
    e.at = 0;
    const f = fetchers.get(k);
    if (f) void load(k, f, true);
  }
}

export function setCache<T>(key: string, updater: (v: T | undefined) => T) {
  const e = cache.get(key);
  cache.set(key, { ...(e ?? { loading: false, at: Date.now() }), data: updater(e?.data as T | undefined) });
  emit();
}
