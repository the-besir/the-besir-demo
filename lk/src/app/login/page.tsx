'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LoginShell } from '@lk/ui';
import { bp, api } from '@lk/web/client';

/** 데모 로그인: 계정 없이 누르기만 하면 샘플 현장으로 들어간다. 누를 때마다 처음 상태로 돌아간다 */
function LoginForm() {
  const next = useSearchParams().get('next') || bp('/');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('session/login', { body: {} });
      const dest = new URL(next, window.location.origin);
      window.location.href = dest.origin === window.location.origin ? dest.href : bp('/');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <LoginShell
      logo={bp('/logo.png')}
      logoAlt="엘케이빌더"
      title={
        <>
          상담부터 준공까지
          <br />한 곳에서
        </>
      }
      desc="대표와 직원이 같은 화면을 권한에 맞게 봐요."
      tags={['문의 · 상담', '견적 스튜디오', '현장 · 공정', '수금 · 손익', 'A/S']}
      caption="(주)엘케이빌더"
    >
      <form onSubmit={submit}>
        <h2 className="tbl-t">로그인</h2>
        <p className="tbl-st">엘케이빌더 데모</p>
        <p style={{ marginBottom: 24, lineHeight: 1.7 }}>계정 없이 로그인을 누르면 샘플 현장으로 들어가요.<br />고친 내용은 이 브라우저에만 남고, 다시 로그인하면 처음으로 돌아가요.</p>
        {error && (
          <div className="note red" role="alert" style={{ marginBottom: 12 }}>
            {error}
          </div>
        )}
        <button className="btn acc" style={{ width: '100%', height: 48 }} disabled={busy}>
          {busy ? '확인하는 중' : '로그인'}
        </button>
        
      </form>
    </LoginShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
