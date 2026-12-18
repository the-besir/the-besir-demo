import { Raw, match, type App, type Ctx } from './core';
import { ROUTES } from './routes';

export { Raw } from './core';
export type { App } from './core';

export interface MockResult {
  status: number;
  body: BodyInit | null;
  contentType: string;
}

/**
 * /api/<path> 요청 하나를 하드코딩 데이터로 답한다.
 * 맞는 경로가 없으면 GET 은 404(화면에 '데모 데이터 없음' 알림), 저장 · 수정은 보낸 값을 그대로 돌려준다.
 */
export async function dispatch(app: App, method: string, path: string, query: URLSearchParams, body: unknown): Promise<MockResult> {
  const parts = path.replace(/^\/|\/$/g, '').split('/');
  for (const r of ROUTES) {
    const params = match(r, method, parts, app);
    if (!params) continue;
    const ctx: Ctx = { app, method, path: parts.join('/'), params, query, body };
    const out = await r.handler(ctx);
    if (out instanceof Raw) return { status: out.status, body: out.body, contentType: out.contentType };
    if (out === undefined) return { status: 204, body: null, contentType: 'application/json' };
    return { status: 200, body: JSON.stringify(out), contentType: 'application/json' };
  }
  if (method === 'GET') {
    console.warn(`[demo] 데이터 없는 GET /api/${path}`);
    return { status: 404, body: JSON.stringify({ message: `데모 데이터가 없어요 (${path})` }), contentType: 'application/json' };
  }
  return { status: 200, body: JSON.stringify({ id: `demo-${Date.now().toString(36)}`, ok: true, ...(body && typeof body === 'object' ? body : {}) }), contentType: 'application/json' };
}
