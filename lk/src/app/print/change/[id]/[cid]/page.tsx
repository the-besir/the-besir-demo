import ids from '@/demo-ids.json';
import View from './view';

/** 정적 파일로 만들 주소 (데모에 있는 것만) */
export const dynamicParams = false;
export function generateStaticParams() {
  return ids.proj.flatMap((id) => Array.from({ length: 6 }, (_, i) => ({ id, cid: `new-i${i + 1}` })));
}

export default function Page({ params }: { params: Promise<{ id: string; cid: string }> }) {
  return <View params={params} />;
}
