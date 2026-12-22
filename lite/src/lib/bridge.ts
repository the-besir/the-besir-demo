'use client';

/** 앱 셸(app-bridge/bridge.js)이 넣어 주는 window.liteApp. 웹 브라우저에서는 없다 */
import { useEffect, useState } from 'react';

export interface PushDetail {
  token: string;
  platform: 'ios' | 'android';
  sandbox: boolean;
}

export interface LiteApp {
  isApp: true;
  platform: 'ios' | 'android';
  version: string;
  pushToken: PushDetail | null;
  share(v: { title?: string; text?: string; url?: string }): Promise<void>;
  openExternal(url: string): void;
  setTheme(v: { statusBar: 'light' | 'dark'; background?: string }): void;
  requestPush(): Promise<PushDetail | null>;
  openSettings(): void;
}

declare global {
  interface Window {
    liteApp?: LiteApp;
  }
}

export function getBridge(): LiteApp | null {
  return typeof window !== 'undefined' ? (window.liteApp ?? null) : null;
}

export function useBridge(): LiteApp | null {
  const [b, setB] = useState<LiteApp | null>(null);
  useEffect(() => setB(getBridge()), []);
  return b;
}
