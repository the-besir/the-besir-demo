/**
 * 데모용 가짜 API 의 뼈대.
 *
 * 화면은 원래 /api/<경로> → server /api/v1/<경로> 로 갔다. 데모에서는 packages/web/src/bff.ts 가
 * 서버 대신 여기 dispatch() 를 부르고, routes/*.ts 에 적은 하드코딩 데이터를 돌려준다.
 */

export type App = 'admin' | 'portal';

export interface Ctx {
  app: App;
  method: string;
  /** 앞뒤 / 없는 경로 (예: stores/st-01) */
  path: string;
  /** 경로의 :이름 자리 값 */
  params: Record<string, string>;
  query: URLSearchParams;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
}

/** JSON 이 아닌 응답(그림 · 소리)이나 상태 코드를 바꿀 때 */
export class Raw {
  constructor(
    readonly body: BodyInit | null,
    readonly contentType = 'application/json',
    readonly status = 200,
  ) {}
}

export type Handler = (ctx: Ctx) => unknown;

export interface Route {
  /** 정하면 그 앱(admin · portal)에서만 쓴다 */
  app?: App;
  method: string;
  parts: string[];
  handler: Handler;
}

const make =
  (method: string) =>
  (pattern: string, handler: Handler | object | string | number | boolean | null): Route => ({
    method,
    parts: pattern.replace(/^\/|\/$/g, '').split('/'),
    handler: typeof handler === 'function' ? (handler as Handler) : () => handler,
  });

/** get('stores/:id', ctx => ...) 또는 get('stores', 고정값) */
export const get = make('GET');
export const post = make('POST');
export const put = make('PUT');
export const patch = make('PATCH');
export const del = make('DELETE');
/** 어떤 방식이든 */
export const any = make('*');

/** 이 목록을 한 앱에서만 쓰게 (같은 경로를 본사 · 점주가 다르게 답할 때) */
export const only = (app: App, routes: Route[]): Route[] => routes.map((r) => ({ ...r, app }));

export function match(route: Route, method: string, parts: string[], app?: App): Record<string, string> | null {
  if (route.app && app && route.app !== app) return null;
  if (route.method !== '*' && route.method !== method) return null;
  if (route.parts.length !== parts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < parts.length; i++) {
    const p = route.parts[i];
    if (p.startsWith(':')) params[p.slice(1)] = decodeURIComponent(parts[i]);
    else if (p !== parts[i]) return null;
  }
  return params;
}

/** 저장 · 수정 · 삭제 요청에 돌려줄 기본 답: 보낸 값에 id 를 붙여 그대로 */
export const echo = (ctx: Ctx) => ({
  id: ctx.params.id ?? `demo-${Date.now().toString(36)}`,
  ...(ctx.body && typeof ctx.body === 'object' ? ctx.body : {}),
  ok: true,
});
