'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ENTRIES, type Entry } from '../lib';

const KEY = 'demo.panel';

/**
 * 데모 화면 왼쪽 패널: 더비서 데모로 돌아가기 · 화면 설명 · 조작 · 다른 화면.
 * 접으면 패널이 사라지고 왼쪽 아래에 '더비서 데모' 플로팅 단추가 뜬다. 펼치면 단추는 없어진다.
 * 접힘 상태는 브라우저에 기억한다.
 */
export function useDemoPanel() {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (localStorage.getItem(KEY) === 'closed') setOpen(false);
  }, []);
  const set = (v: boolean) => {
    setOpen(v);
    localStorage.setItem(KEY, v ? 'open' : 'closed');
  };
  return [open, set] as const;
}

export function DemoPanel({
  entry,
  open,
  onOpen,
  onReload,
  children,
}: {
  entry: Entry;
  open: boolean;
  onOpen: (v: boolean) => void;
  onReload: () => void;
  /** 화면별 추가 조작 (휴대폰 크기 등) */
  children?: React.ReactNode;
}) {
  const others = ENTRIES.filter((e) => e.key !== entry.key);
  return (
    <>
      <aside className={`demo-side ${open ? '' : 'closed'}`} aria-hidden={!open}>
        <div className="demo-side-in">
          <div className="demo-top">
            <Link href="/" className="frame-back">
              ← 더비서 데모
            </Link>
            <button className="demo-fold" onClick={() => onOpen(false)} title="패널 접기" aria-label="패널 접기">
              <Chevron left />
            </button>
          </div>
          <div className="nav-who">안성깍두기 · {entry.who}</div>
          <h1>{entry.title}</h1>
          <p>{entry.desc}</p>

          {children}

          <div className="frame-actions">
            <button className="frame-btn" onClick={onReload}>
              ↻ 새로고침
            </button>
            <a className="frame-btn" href={entry.src} target="_blank" rel="noreferrer">
              새 탭에서 열기 ↗
            </a>
          </div>

          <div className="frame-label">다른 화면</div>
          <div className="frame-links">
            {others.map((e) => (
              <Link key={e.key} href={e.href}>
                <span className="fl-ic">{e.key === 'web' ? <Monitor /> : <Phone />}</span>
                <span className="fl-tx">
                  {e.title}
                  <small>{e.key === 'web' ? '웹 · PC 화면' : '앱 · 휴대폰 화면'}</small>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </aside>

      {!open && (
        <button className="demo-float" onClick={() => onOpen(true)} title="데모 패널 펼치기">
          <b>더비서</b>
          <span>데모</span>
          <Chevron />
        </button>
      )}
    </>
  );
}

const Chevron = ({ left }: { left?: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden style={{ transform: left ? 'rotate(180deg)' : undefined }}>
    <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Monitor = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="1.8" y="2.6" width="14.4" height="9.8" rx="1.8" />
    <path d="M6.5 15.6h5M9 12.4v3.2" />
  </svg>
);

const Phone = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="4.6" y="1.6" width="8.8" height="14.8" rx="2.2" />
    <path d="M7.8 13.6h2.4" />
  </svg>
);
