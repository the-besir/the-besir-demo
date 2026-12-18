import { NextResponse, type NextRequest } from 'next/server';
import { dispatch, type App } from '@the-besir/mock';

/**
 * 데모용 API 중계. 원래는 admin·portal 의 /api/* 요청을 server 로 넘겼지만,
 * 데모에는 server 가 없어서 packages/mock 의 하드코딩 데이터로 바로 답한다.
 *
 * - POST /api/session/login   → 아무 아이디 · 비밀번호나 통과, 로그인 쿠키만 둔다
 * - POST /api/session/logout  → 쿠키 삭제
 * - GET  /api/_img/<seed>     → 데모 그림(SVG)
 * - PUT  /api/_upload         → 파일 올리기 흉내
 * - 그 밖의 /api/<경로>        → packages/mock/src/routes/*.ts
 */
export interface BffOptions {
  /** 쿠키 이름 앞부분. admin 은 kk_admin, portal 은 kk_owner */
  cookie: string;
  /** 원래 로그인 경로 (데모에서는 쓰지 않음, 호출부 호환용) */
  loginPath: string;
}

const COLORS = ['#e8590c', '#c2410c', '#b45309', '#a16207', '#be123c', '#9f1239', '#7c2d12', '#334155', '#0f766e', '#1d4ed8'];

function demoImage(seed: string, label: string, w: number, h: number) {
  let n = 0;
  for (const c of seed) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const a = COLORS[n % COLORS.length];
  const b = COLORS[(n >> 3) % COLORS.length];
  const fs = Math.round(Math.min(w, h) / 12);
  const esc = (s: string) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect width="100%" height="100%" fill="url(#g)"/>
<circle cx="${w * 0.78}" cy="${h * 0.22}" r="${Math.min(w, h) * 0.18}" fill="#fff" opacity=".12"/>
<circle cx="${w * 0.15}" cy="${h * 0.85}" r="${Math.min(w, h) * 0.28}" fill="#fff" opacity=".08"/>
<text x="50%" y="50%" fill="#fff" font-family="Pretendard, Apple SD Gothic Neo, sans-serif" font-size="${fs}" font-weight="700" text-anchor="middle" dominant-baseline="middle">${esc(label || '안성깍두기')}</text>
</svg>`;
}

export function createBff(opts: BffOptions) {
  const app: App = opts.cookie === 'kk_owner' ? 'portal' : 'admin';
  const RT = `${opts.cookie}_rt`;
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

  async function handle(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
    const { path } = await ctx.params;
    const joined = path.join('/');

    if (joined === 'session/login') {
      const res = NextResponse.json({ ok: true });
      res.cookies.set(RT, 'demo', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 });
      return res;
    }
    if (joined === 'session/logout') {
      const res = new NextResponse(null, { status: 204 });
      res.cookies.delete(RT);
      return res;
    }
    if (path[0] === '_img') {
      const q = req.nextUrl.searchParams;
      const w = Math.min(Number(q.get('w')) || 800, 2000);
      const h = Math.min(Number(q.get('h')) || 800, 2000);
      return new NextResponse(demoImage(path.slice(1).join('/'), q.get('l') ?? '', w, h), {
        headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=86400' },
      });
    }
    if (path[0] === '_upload') return new NextResponse(null, { status: 200 });

    let body: unknown;
    if (!['GET', 'HEAD'].includes(req.method)) {
      const text = await req.text();
      try {
        body = text ? JSON.parse(text) : undefined;
      } catch {
        body = undefined;
      }
    }
    const r = await dispatch(app, req.method, joined, req.nextUrl.searchParams, body);
    // 가짜 데이터 안의 데모 주소(그림 · 업로드 · 화면 이동)에 앱 경로(/hq · /owner)를 붙인다
    const out = base && typeof r.body === 'string' ? r.body.replace(/"\/(api\/_|cal\/google\?)/g, `"${base}/$1`) : r.body;
    return new NextResponse(out, { status: r.status, headers: { 'content-type': r.contentType } });
  }

  return { GET: handle, POST: handle, PUT: handle, PATCH: handle, DELETE: handle };
}

/** 데모는 로그인 없이 바로 들어간다 (로그인 화면은 /login 으로 직접 볼 수 있다) */
export function hasSession(_req: NextRequest, _cookie: string) {
  return true;
}
