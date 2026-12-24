import type { Metadata } from 'next';
import ids from '@/demo-ids.json';
import View from './view';

export const metadata: Metadata = { title: '견적서 · 엘케이빌더', robots: { index: false, follow: false } };
export const dynamicParams = false;
export function generateStaticParams() {
  return ids.est.map((token) => ({ token }));
}

export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return <View params={params} />;
}
