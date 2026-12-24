'use client';

import { Segmented } from '@lite/ui';
import { useEffect, useState } from 'react';
import { readTheme, saveTheme, type ThemeMode } from '@/lib/theme';

/** 설정 > 화면: 밝게 · 어둡게 · 기기 설정 */
export function ThemeRow() {
  const [mode, setMode] = useState<ThemeMode>('light');
  useEffect(() => setMode(readTheme()), []);
  return (
    <Segmented
      full
      value={mode}
      onChange={(v) => (setMode(v), saveTheme(v))}
      options={[
        { value: 'light', label: '밝게' },
        { value: 'dark', label: '어둡게' },
        { value: 'system', label: '기기 설정' },
      ]}
    />
  );
}
