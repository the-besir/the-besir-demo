import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // 배포: 정적 파일로 만들어 home/out 아래에 합친다 (scripts/build-site.mjs)
  output: process.env.DEMO_EXPORT ? 'export' : undefined,
  // 디자이너 화면에 개발 표시(N)가 겹치지 않게
  devIndicators: false,
  // 시안 검토 막대의 저장 주소(src/app/dev-review/route.dev.ts)는 개발 서버에서만 켠다.
  // 정적 빌드(DEMO_EXPORT) · 운영 빌드에는 들어가지 않는다
  pageExtensions: process.env.NODE_ENV === 'production' || process.env.DEMO_EXPORT ? ['tsx', 'ts'] : ['tsx', 'ts', 'dev.ts'],
  // 데모: 14000 안내 화면(home) 아래 /hq 로 들어온다
  basePath: '/hq',
  // 데모: 2차 기능 · AI 연결 화면까지 모두 보이게
  env: {
    NEXT_PUBLIC_PHASE2: 'on',
    NEXT_PUBLIC_AI_CONNECT: 'on',
    NEXT_PUBLIC_BASE_PATH: '/hq',
    NEXT_PUBLIC_PORTAL_URL: '/owner',
    // 시안 검토용 링크를 만들 때만 켠다: SKIN_SWITCH=1 pnpm build:site (운영 배포에서는 시안 전환 버튼이 안 보인다)
    NEXT_PUBLIC_SKIN_SWITCH: process.env.SKIN_SWITCH ? 'on' : '',
  },
  transpilePackages: ['@the-besir/ui', '@the-besir/web', '@the-besir/mock'],
};

export default nextConfig;
