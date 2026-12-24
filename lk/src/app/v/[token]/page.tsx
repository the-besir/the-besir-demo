import type { Metadata } from 'next';
import ids from '@/demo-ids.json';
import View from './view';

export const metadata: Metadata = { title: '일정 모아보기 · 엘케이빌더', robots: { index: false, follow: false } };
export const dynamicParams = false;
export function generateStaticParams() {
  return ids.team.map((token) => ({ token }));
}

export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return <View params={params} />;
}
