import type { NextConfig } from 'next';

/**
 * 데모 입구. localhost:14000 하나로 들어오면
 * - /         안내 화면 (본사 웹 · 본사 앱 · 점주 웹앱 고르기)
 * - /app/hq   본사 앱 (휴대폰 화면 크기)
 * - /app/owner 점주 웹앱 (휴대폰 화면 크기)
 * - /hq/*     본사 콘솔(admin, 14001)로 넘김
 * - /owner/*  점주 포털(portal, 14002)로 넘김
 * - /web/lite · /app/lite  더비서 라이트 사장님 앱 (PC · 휴대폰)
 * - /lite/*   더비서 라이트(lite, 14003)로 넘김
 * - /web/lk · /app/lk  엘케이빌더 콘솔 (PC · 휴대폰)
 * - /lk/*     엘케이빌더(lk, 14004)로 넘김
 * 개발(pnpm dev)에서는 위처럼 넘기고, 배포(pnpm build:site)는 세 앱을 정적 파일로 만들어
 * home/out 아래에 hq · owner 폴더로 합친다 (scripts/build-site.mjs). Vercel 프로젝트는 하나.
 */
const HQ = (process.env.HQ_URL ?? 'http://localhost:14001').replace(/\/$/, '');
const OWNER = (process.env.OWNER_URL ?? 'http://localhost:14002').replace(/\/$/, '');
const LITE = (process.env.LITE_URL ?? 'http://localhost:14003').replace(/\/$/, '');

const LK = (process.env.LK_URL ?? 'http://localhost:14004').replace(/\/$/, '');

const EXPORT = !!process.env.DEMO_EXPORT;

const nextConfig: NextConfig = {
  // 디자이너 화면에 개발 표시(N)가 겹치지 않게
  devIndicators: false,
  output: EXPORT ? 'export' : undefined,
  ...(EXPORT ? {} : { rewrites }),
};

async function rewrites() {
  return [
      { source: '/hq', destination: `${HQ}/hq` },
      { source: '/hq/:path*', destination: `${HQ}/hq/:path*` },
      { source: '/owner', destination: `${OWNER}/owner` },
    { source: '/owner/:path*', destination: `${OWNER}/owner/:path*` },
    { source: '/lite', destination: `${LITE}/lite` },
    { source: '/lite/:path*', destination: `${LITE}/lite/:path*` },
    { source: '/lk', destination: `${LK}/lk` },
    { source: '/lk/:path*', destination: `${LK}/lk/:path*` },
  ];
}

export default nextConfig;
