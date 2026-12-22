'use client';

import { useSyncExternalStore } from 'react';

/** lg(1024px) 이상인지. 서버 렌더에서는 false */
export function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia('(min-width: 1024px)');
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia('(min-width: 1024px)').matches,
    () => false,
  );
}
