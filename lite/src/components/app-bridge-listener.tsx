'use client';

/** 앱 셸 이벤트: 푸시 토큰 → 서버 등록, 알림 누름 → 앱 안 이동, 앱 복귀 → 새로 읽기 */
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { PushDetail } from '@/lib/bridge';
import { invalidate } from '@/lib/query';

async function register(d: PushDetail) {
  await fetch('/api/push/token', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: d.token, platform: d.platform, sandbox: d.sandbox }),
  }).catch(() => {});
}

export function AppBridgeListener() {
  const router = useRouter();
  useEffect(() => {
    const onToken = (e: Event) => void register((e as CustomEvent<PushDetail>).detail);
    const onOpen = (e: Event) => {
      const url = (e as CustomEvent<{ url: string }>).detail?.url;
      if (!url) return;
      const u = new URL(url, location.origin);
      if (u.origin !== location.origin) return;
      e.preventDefault();
      router.push(u.pathname + u.search);
    };
    const onResume = () => {
      invalidate('inbox:');
      invalidate('home:');
      invalidate('conns:');
    };
    window.addEventListener('lite-push-token', onToken);
    window.addEventListener('lite-push-open', onOpen);
    window.addEventListener('lite-resume', onResume);
    // 이미 받은 토큰이 있으면 한 번 등록
    if (window.liteApp?.pushToken) void register(window.liteApp.pushToken);
    return () => {
      window.removeEventListener('lite-push-token', onToken);
      window.removeEventListener('lite-push-open', onOpen);
      window.removeEventListener('lite-resume', onResume);
    };
  }, [router]);
  return null;
}
