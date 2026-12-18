import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // 디자이너 화면에 개발 표시(N)가 겹치지 않게
  devIndicators: false,
  // 데모: 14000 안내 화면(home) 아래 /hq 로 들어온다
  basePath: '/hq',
  // 데모: 2차 기능 · AI 연결 화면까지 모두 보이게
  env: { NEXT_PUBLIC_PHASE2: 'on', NEXT_PUBLIC_AI_CONNECT: 'on', NEXT_PUBLIC_BASE_PATH: '/hq', NEXT_PUBLIC_PORTAL_URL: '/owner' },
  transpilePackages: ['@the-besir/ui', '@the-besir/web', '@the-besir/mock'],
};

export default nextConfig;
