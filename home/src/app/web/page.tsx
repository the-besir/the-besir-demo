'use client';

import { useRef } from 'react';
import { DemoPanel, useDemoPanel } from '../../components/demo-panel';
import { ENTRIES } from '../../lib';

/** 본사 웹: 왼쪽 데모 패널 + 오른쪽에 본사 콘솔(/hq)을 화면 가득 */
export default function WebFrame() {
  const entry = ENTRIES.find((e) => e.key === 'web')!;
  const [open, setOpen] = useDemoPanel();
  const frame = useRef<HTMLIFrameElement>(null);
  return (
    <main className="demo-shell k-web">
      <DemoPanel entry={entry} open={open} onOpen={setOpen} onReload={() => frame.current?.contentWindow?.location.reload()} />
      <section className="web-stage">
        <iframe ref={frame} src={entry.src} title={entry.title} allow="microphone; clipboard-write" />
      </section>
    </main>
  );
}
