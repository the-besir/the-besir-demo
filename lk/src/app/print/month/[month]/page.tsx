import View from './view';

/** 정적 파일로 만들 주소 (데모에 있는 것만) */
export const dynamicParams = false;
export function generateStaticParams() {
  return Array.from({ length: 24 }, (_, i) => ({ month: `${2026 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}` }));
}

export default function Page({ params }: { params: Promise<{ month: string }> }) {
  return <View params={params} />;
}
