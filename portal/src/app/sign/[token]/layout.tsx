/** 정적 사이트로 만들 때 미리 만들어 둘 서명 링크 (그 밖의 주소는 vercel.json 이 demo-token 으로 보낸다) */
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ token: 'demo-token' }, { token: 'demo-done' }, { token: 'demo-noauth' }];
}

export default function SignLayout({ children }: { children: React.ReactNode }) {
  return children;
}
