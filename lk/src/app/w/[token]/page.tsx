import type { Metadata } from 'next';
import ids from '@/demo-ids.json';
import View from './view';

export const metadata: Metadata = { title: '출근 · 퇴근 찍기', robots: { index: false, follow: false } };
export const dynamicParams = false;
export function generateStaticParams() {
  return ids.proj.map((token) => ({ token }));
}

export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return <View params={params} />;
}
