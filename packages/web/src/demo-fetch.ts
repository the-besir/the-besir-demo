import { dispatch, type App } from '@the-besir/mock';

/**
 * 데모: 서버 없이 브라우저 안에서 /api/* 를 답한다.
 *
 * 화면 코드는 원래대로 fetch(`${BASE}/api/...`) 를 부르고, 여기서 그 요청만 가로채 packages/mock 의
 * 하드코딩 데이터로 Response 를 만들어 준다. 그래서 정적 사이트(한 Vercel 프로젝트)로도 배포된다.
 * - session/login · logout: 늘 통과
 * - _upload: 파일 올리기 흉내 (200)
 * - 그 밖의 경로: packages/mock/src/routes/*.ts
 */
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
const APP: App = BASE === '/owner' ? 'portal' : 'admin';
const PREFIX = `${BASE}/api/`;

let installed = false;

export function installDemoFetch() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const orig = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(raw, window.location.href);
    if (url.origin !== window.location.origin) return orig(input, init);
    // 가짜 데이터가 주는 올리기 주소(/api/_upload)는 앱 경로 없이 올 수 있다
    const at = url.pathname.startsWith(PREFIX) ? PREFIX.length : url.pathname.startsWith('/api/_') ? '/api/'.length : -1;
    if (at < 0) return orig(input, init);

    const path = decodeURI(url.pathname.slice(at));
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    if (path === 'session/login') return json({ ok: true });
    if (path === 'session/logout') return new Response(null, { status: 204 });
    if (path.startsWith('_upload')) {
      await keepUpload(url.searchParams.get('id'), init?.body);
      return new Response(null, { status: 200 });
    }

    let body: unknown;
    if (typeof init?.body === 'string') {
      try {
        body = JSON.parse(init.body);
      } catch {
        body = undefined;
      }
    }
    // 실제 서버처럼 아주 잠깐 기다린다 (불러오는 중 화면이 번쩍이지 않을 만큼)
    await new Promise((r) => setTimeout(r, 60));
    const r = await dispatch(APP, method, path, url.searchParams, body);
    return new Response(r.status === 204 ? null : r.body, { status: r.status, headers: { 'content-type': r.contentType } });
  };
}

/** 올린 사진을 작게 줄여 이 탭에 둔다. 데모에는 저장소가 없어 목록 · 이어 쓰기에서 이 그림을 쓴다 (packages/mock/src/base.ts 의 upImg) */
async function keepUpload(id: string | null, body: BodyInit | null | undefined) {
  const f = body instanceof FormData ? body.get('') : null;
  if (!id || !(f instanceof Blob)) return;
  const w = window as unknown as { __demoFiles?: Record<string, string> };
  const all = (w.__demoFiles ??= {});
  if (f.type.startsWith('image/')) {
    const bm = await createImageBitmap(f).catch(() => null);
    if (!bm) return;
    const k = Math.min(1, 900 / Math.max(bm.width, bm.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bm.width * k);
    c.height = Math.round(bm.height * k);
    c.getContext('2d')?.drawImage(bm, 0, 0, c.width, c.height);
    all[id] = c.toDataURL('image/jpeg', 0.8);
  } else all[id] = URL.createObjectURL(f);
}

const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } });
