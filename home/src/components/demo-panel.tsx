'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ENTRIES, type Entry } from '../lib';

const KEY = 'demo.panel';

/** 다른 화면 목록을 나누는 브랜드 (안내 화면과 같은 순서) */
const BRANDS = [
  { product: 'erp', name: '안성깍두기' },
  { product: 'lite', name: '더비서 라이트' },
  { product: 'lk', name: '엘케이빌더' },
] as const;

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
          <div className="nav-who">{BRANDS.find((b) => b.product === entry.product)!.name} · {entry.who}</div>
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
          {BRANDS.map((b) => {
            const list = others.filter((e) => e.product === b.product);
            if (!list.length) return null;
            return (
              <div key={b.product} className={`fl-group ${b.product}`}>
                <div className="fl-brand">
                  {b.product === 'lite' ? <span className="nav-lite-mark">LITE</span> : <img src={b.product === 'lk' ? '/logo-lk.png' : '/logo-w.png'} alt="" />}
                  {b.name}
                </div>
                <div className="frame-links">
                  {list.map((e) => (
                    <Link key={e.key} href={e.href}>
                      <span className="fl-ic">{e.pc ? <Monitor /> : <Phone />}</span>
                      <span className="fl-tx">
                        {e.title}
                        <small>{e.pc ? '웹 · PC 화면' : '앱 · 휴대폰 화면'}</small>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {!open && <DemoFloat onOpen={() => onOpen(true)} />}
    </>
  );
}

const POS_KEY = 'demo.float.pos';
const MARGIN = 12;

/**
 * 패널을 접었을 때 뜨는 '더비서 데모' 단추. 끌어서 화면 어디로든 옮길 수 있고(자리는 기억), 그냥 누르면 패널이 펼쳐진다.
 * 끄는 동안에는 화면(iframe)이 마우스를 가져가지 않게 body 에 demo-dragging 을 붙인다.
 */
function DemoFloat({ onOpen }: { onOpen: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null);

  const clamp = (x: number, y: number) => {
    const el = ref.current;
    const w = el?.offsetWidth ?? 140;
    const h = el?.offsetHeight ?? 44;
    return {
      x: Math.min(Math.max(MARGIN, x), window.innerWidth - w - MARGIN),
      y: Math.min(Math.max(MARGIN, y), window.innerHeight - h - MARGIN),
    };
  };

  // 처음 자리: 기억해 둔 곳, 없으면 왼쪽 아래
  useEffect(() => {
    let p: { x: number; y: number } | null = null;
    try {
      p = JSON.parse(localStorage.getItem(POS_KEY) ?? 'null');
    } catch {}
    const h = ref.current?.offsetHeight ?? 44;
    setPos(clamp(p?.x ?? 20, p?.y ?? window.innerHeight - h - 20));
    const onResize = () => setPos((q) => (q ? clamp(q.x, q.y) : q));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const down = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    document.body.classList.add('demo-dragging');
  };
  const move = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;
    d.moved = true;
    setPos(clamp(e.clientX - d.dx, e.clientY - d.dy));
  };
  const up = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    document.body.classList.remove('demo-dragging');
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!d) return;
    if (d.moved) {
      const r = e.currentTarget.getBoundingClientRect();
      localStorage.setItem(POS_KEY, JSON.stringify({ x: r.left, y: r.top }));
    } else onOpen();
  };

  return (
    <button
      ref={ref}
      className={`demo-float ${pos ? '' : 'pending'}`}
      style={pos ? { left: pos.x, top: pos.y } : undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      title="누르면 데모 패널이 펼쳐져요 · 끌어서 옮길 수 있어요"
    >
      <Grip />
      <b>더비서</b>
      <span>데모</span>
      <Chevron />
    </button>
  );
}

const Grip = () => (
  <svg className="df-grip" width="10" height="16" viewBox="0 0 10 16" aria-hidden>
    {[3, 8, 13].map((y) => (
      <g key={y}>
        <circle cx="2.5" cy={y} r="1.3" />
        <circle cx="7.5" cy={y} r="1.3" />
      </g>
    ))}
  </svg>
);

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
