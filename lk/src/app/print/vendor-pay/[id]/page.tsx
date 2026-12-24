import ids from '@/demo-ids.json';
import View from './view';

/** 정적 파일로 만들 주소 (데모에 있는 것만) */
export const dynamicParams = false;
export function generateStaticParams() {
  return [...ids.vendor, 'none'].map((id) => ({ id }));
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <View params={params} />;
}
