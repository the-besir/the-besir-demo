import type { NextConfig } from 'next';

/**
 * 더비서 라이트 사장님 앱 (데모). 실제 코드는 the-besir-lite/app 와 같고, API 만 lib/demo.ts 가짜 데이터.
 * 14000 안내 화면(home) 아래 /lite 로 들어온다. 배포는 정적 파일로 home/out/lite 에 합친다.
 */
const nextConfig: NextConfig = {
  output: process.env.DEMO_EXPORT ? 'export' : undefined,
  devIndicators: false,
  basePath: '/lite',
  env: { NEXT_PUBLIC_BASE_PATH: '/lite' },
  images: { unoptimized: true },
  transpilePackages: ['@lite/ui'],
};

export default nextConfig;
