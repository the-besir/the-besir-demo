import type { NextConfig } from 'next';

/**
 * 엘케이빌더 콘솔 (데모). 화면 코드는 the-besir/brand-lk-builder 의 admin 과 같고,
 * API 는 packages/lk-web/src/demo.ts 가 브라우저 안에서 가짜 데이터로 답한다.
 * 14000 안내 화면(home) 아래 /lk 로 들어온다. 배포는 정적 파일로 home/out/lk 에 합친다.
 */
const nextConfig: NextConfig = {
  output: process.env.DEMO_EXPORT ? 'export' : undefined,
  devIndicators: false,
  basePath: '/lk',
  env: { NEXT_PUBLIC_BASE_PATH: '/lk' },
  images: { unoptimized: true },
  transpilePackages: ['@lk/ui', '@lk/web'],
};

export default nextConfig;
