'use client';

import { useEffect, useState } from 'react';
import '@lk/web/client';

/** 손님 화면이 데모 서버에서 읽는다. 없는 주소면 null */
export async function read<T>(path: string): Promise<T | null> {
  const r = await fetch(`/api/${path}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${path} ${r.status}`);
  return (await r.json()) as T;
}

const LIVE = 'lk:live';
/** 서명 · 접수처럼 바꾼 뒤 화면을 다시 읽게 한다 */
export const refresh = () => window.dispatchEvent(new Event(LIVE));

export function useLive<T>(load: () => Promise<T>): T | undefined {
  const [v, setV] = useState<T>();
  useEffect(() => {
    const go = () => void load().then(setV);
    go();
    window.addEventListener(LIVE, go);
    return () => window.removeEventListener(LIVE, go);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return v;
}
