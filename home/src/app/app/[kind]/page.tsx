'use client';

import { notFound, useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { DemoPanel, useDemoPanel } from '../../../components/demo-panel';
import { DEVICES, ENTRIES, type DeviceKey } from '../../../lib';

/** 휴대폰 테두리 두께(px) */
const BEZEL = 12;
/** 상태 표시줄 · 홈 막대 높이 */
const STATUS = { iphone: 54, galaxy: 32, se: 20 } as const;
const HOME_BAR = { iphone: 34, galaxy: 0, se: 0 } as const;

/** 본사 앱 · 점주 웹앱을 휴대폰 크기로 띄운다. 화면 높이에 맞춰 휴대폰 전체를 줄인다 */
export default function AppFrame() {
  const { kind } = useParams<{ kind: string }>();
  const entry = ENTRIES.find((e) => e.key === kind && !e.pc);
  const [open, setOpen] = useDemoPanel();
  const stage = useRef<HTMLElement>(null);
  const [dev, setDev] = useState<DeviceKey>('iphone');
  const [scale, setScale] = useState(1);
  const [clock, setClock] = useState('');
  const frame = useRef<HTMLIFrameElement>(null);
  const d = DEVICES.find((x) => x.key === dev)!;
  const outerW = d.w + BEZEL * 2;
  const outerH = d.h + BEZEL * 2;

  useEffect(() => {
    const saved = localStorage.getItem('demo.device') as DeviceKey | null;
    if (saved && DEVICES.some((x) => x.key === saved)) setDev(saved);
  }, []);

  // 휴대폰이 들어갈 자리(패널을 접고 펴면 바뀜)에 맞춰 줄인다
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, (el.clientHeight - 48) / outerH, (el.clientWidth - 40) / outerW));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [outerH, outerW]);

  useEffect(() => {
    const tick = () => {
      const n = new Date();
      setClock(`${n.getHours()}:${String(n.getMinutes()).padStart(2, '0')}`);
    };
    tick();
    const t = setInterval(tick, 15_000);
    return () => clearInterval(t);
  }, []);

  // 라이트를 어둡게 바꾸면 휴대폰 틀(상태 표시줄 · 홈 막대)도 같이 어둡게
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const el = frame.current;
    if (!el || kind !== 'lite') return;
    let mo: MutationObserver | undefined;
    const watch = () => {
      mo?.disconnect();
      const root = el.contentDocument?.documentElement;
      if (!root) return;
      const read = () => setDark(root.dataset.theme === 'dark');
      read();
      mo = new MutationObserver(read);
      mo.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    };
    watch();
    el.addEventListener('load', watch);
    return () => {
      mo?.disconnect();
      el.removeEventListener('load', watch);
    };
  }, [kind]);

  if (!entry) notFound();
  const pick = (k: DeviceKey) => {
    setDev(k);
    localStorage.setItem('demo.device', k);
  };
  const statusH = STATUS[dev];

  return (
    <main className={`demo-shell k-${entry.key}`}>
      <DemoPanel entry={entry} open={open} onOpen={setOpen} onReload={() => frame.current?.contentWindow?.location.reload()}>
        <div className="frame-label">휴대폰 크기</div>
        <div className="frame-seg">
          {DEVICES.map((x) => (
            <button key={x.key} className={x.key === dev ? 'on' : ''} onClick={() => pick(x.key)}>
              {x.label}
              <small>
                {x.w} × {x.h}
              </small>
            </button>
          ))}
        </div>
      </DemoPanel>

      <section className="frame-stage" ref={stage}>
        <div className="phone-fit" style={{ width: outerW * scale, height: outerH * scale }}>
          <div
            className={`phone dev-${dev}`}
            style={{ width: outerW, height: outerH, borderRadius: d.radius + BEZEL, padding: BEZEL, transform: `scale(${scale})` }}
          >
            <div className={`phone-screen ${dark ? 'dark' : ''}`} style={{ borderRadius: d.radius }}>
              <div className="phone-status" style={{ height: statusH }}>
                <span className="ps-time">{clock}</span>
                {d.island && <span className="ps-island" />}
                <span className="ps-icons">
                  <Signal />
                  <Wifi />
                  <Battery />
                </span>
              </div>
              <iframe
                ref={frame}
                src={entry.src}
                title={entry.title}
                style={{ height: d.h - statusH - HOME_BAR[dev] }}
                allow="microphone; clipboard-write"
              />
              {HOME_BAR[dev] > 0 && (
                <div className="phone-homebar" style={{ height: HOME_BAR[dev] }}>
                  <span className="ps-home" />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

const Signal = () => (
  <svg width="17" height="11" viewBox="0 0 17 11" aria-hidden>
    <rect x="0" y="7" width="3" height="4" rx="1" />
    <rect x="4.5" y="5" width="3" height="6" rx="1" />
    <rect x="9" y="2.5" width="3" height="8.5" rx="1" />
    <rect x="13.5" y="0" width="3" height="11" rx="1" />
  </svg>
);
const Wifi = () => (
  <svg width="15" height="11" viewBox="0 0 15 11" aria-hidden>
    <path d="M7.5 2.2c2.1 0 4 .8 5.4 2.1l1.1-1.1A9.2 9.2 0 0 0 7.5.6 9.2 9.2 0 0 0 1 3.2l1.1 1.1A7.6 7.6 0 0 1 7.5 2.2Zm0 3.2c1.2 0 2.3.5 3.2 1.2l1.1-1.1a6.1 6.1 0 0 0-8.6 0l1.1 1.1c.9-.7 2-1.2 3.2-1.2Zm0 3.2c-.4 0-.8.2-1.1.4L7.5 10l1.1-1c-.3-.2-.7-.4-1.1-.4Z" />
  </svg>
);
const Battery = () => (
  <svg width="26" height="12" viewBox="0 0 26 12" aria-hidden>
    <rect x=".5" y=".5" width="22" height="11" rx="3.5" fill="none" stroke="currentColor" opacity=".4" />
    <rect x="2" y="2" width="17" height="8" rx="2" />
    <rect x="23.5" y="4" width="1.8" height="4" rx=".9" opacity=".4" />
  </svg>
);
