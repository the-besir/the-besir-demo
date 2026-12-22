'use client';

import { useRef } from 'react';
import { DemoPanel, useDemoPanel } from './demo-panel';
import { ENTRIES, type Entry } from '../lib';

/** PC 화면: 왼쪽 데모 패널 + 오른쪽에 실제 앱을 화면 가득 */
export function WebFrame({ k }: { k: Entry['key'] }) {
  const entry = ENTRIES.find((e) => e.key === k)!;
  const [open, setOpen] = useDemoPanel();
  const frame = useRef<HTMLIFrameElement>(null);
  return (
    <main className={`demo-shell k-${entry.key}`}>
      <DemoPanel entry={entry} open={open} onOpen={setOpen} onReload={() => frame.current?.contentWindow?.location.reload()} />
      <section className="web-stage">
        <iframe ref={frame} src={entry.src} title={entry.title} allow="microphone; clipboard-write" />
      </section>
    </main>
  );
}
