export const dynamicParams = false;
export function generateStaticParams() {
  return [{ kind: 'hq' }, { kind: 'owner' }, { kind: 'lite' }];
}

export default function KindLayout({ children }: { children: React.ReactNode }) {
  return children;
}
