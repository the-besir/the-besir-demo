import type { Metadata } from 'next';
import ids from '@/demo-ids.json';
import View from './view';

export const metadata: Metadata = { title: '우리 집 공사 현황 · 엘케이빌더', robots: { index: false, follow: false } };
export const dynamicParams = false;
export function generateStaticParams() {
  return ids.home.map((token) => ({ token }));
}

export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return <View params={params} />;
}
