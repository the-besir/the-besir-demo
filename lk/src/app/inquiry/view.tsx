'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { read, useLive } from '@/live';
import { bp } from '@lk/web/client';
import '../client.css';
import { INQUIRY_FORM_DEFAULT, type InquiryFormConfig } from '@lk/shared';
import { InquiryForm } from './form';

/**
 * 공개 상담 문의 폼. 홈페이지 · 리틀리 · 인스타 프로필 등에 링크로 걸고, 링크마다 ?ch= 코드로 들어온 곳을 남긴다.
 * ?embed=1 이면 홈페이지에 끼워 넣기(iframe) 용으로 로고 · 바깥 여백을 뺀다.
 */
function InquiryPage() {
  const sp = useSearchParams();
  const one = (k: string) => sp.get(k) ?? undefined;
  const cfg = useLive(() => read<InquiryFormConfig>('inquiry/form')) ?? INQUIRY_FORM_DEFAULT;
  const ch = one('ch');
  const embed = one('embed') === '1';
  const utm = ['utm_source', 'utm_medium', 'utm_campaign']
    .map((k) => one(k) && `${k}=${one(k)}`)
    .filter(Boolean)
    .join('&');
  return (
    <main
      className="cl"
      style={{
        minHeight: embed ? undefined : '100vh',
        padding: embed ? 0 : '28px 16px 48px',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div style={{ maxWidth: 520, width: '100%' }}>
        {!embed && (
          <div style={{ textAlign: 'center', marginBottom: 18 }}>
            <a href={bp('/inquiry')} aria-label="엘케이빌더" style={{ display: 'inline-block' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="blogo"
                src={bp('/logo.png')}
                alt="엘케이빌더"
                style={{ height: 56, margin: '0 auto 12px' }}
              />
            </a>
            <h1 style={{ fontSize: 24, margin: '0 0 6px' }}>{cfg.title}</h1>
            <p className="mut sm" style={{ margin: 0 }}>
              {cfg.sub}
            </p>
          </div>
        )}
        <InquiryForm cfg={cfg} ch={ch} utm={utm || undefined} />
      </div>
    </main>
  );
}

export default function View() {
  return (
    <Suspense>
      <InquiryPage />
    </Suspense>
  );
}
