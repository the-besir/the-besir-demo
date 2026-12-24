'use client';

import { useEffect } from 'react';
import { applyTheme } from '@/lib/theme';

/** 화면 모드를 맞춘다. 기기 설정을 따라갈 때는 기기가 바뀌면 바로 따라간다 */
export function ThemeWatch() {
  useEffect(() => {
    applyTheme();
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme();
    mq.addEventListener('change', on);
    window.addEventListener('storage', on);
    return () => {
      mq.removeEventListener('change', on);
      window.removeEventListener('storage', on);
    };
  }, []);
  return null;
}
