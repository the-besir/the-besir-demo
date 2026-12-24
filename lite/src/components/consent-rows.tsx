'use client';

/** 설정 > 약관 및 정책: 동의 · 미동의 전환. 필수 동의는 한 번 동의하면 잠근다 (철회는 탈퇴로) */
import { CONSENTS, type ConsentKind, type ConsentState } from '@lite/shared';
import { cn, useToast } from '@lite/ui';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useQuery } from '@/lib/query';

const day = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
};

export function ConsentRows() {
  const toast = useToast();
  const q = useQuery('consents', () => api.consents());
  const [busy, setBusy] = useState<ConsentKind | null>(null);
  const [local, setLocal] = useState<Partial<Record<ConsentKind, ConsentState>>>({});

  const set = async (kind: ConsentKind, agreed: boolean) => {
    setBusy(kind);
    try {
      const r = await api.setConsent(kind, agreed);
      setLocal((m) => ({ ...m, [kind]: r }));
      const when = r.at ? day(r.at) : '';
      toast(`${when} ${CONSENTS[kind].title.replace(/ 동의$/, '')}에 ${agreed ? '동의했어요' : '동의를 철회했어요'}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : '저장하지 못했어요', { tone: 'bad' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      {(Object.keys(CONSENTS) as ConsentKind[]).map((kind) => {
        const c = CONSENTS[kind];
        const s = local[kind] ?? q.data?.find((x) => x.kind === kind);
        const agreed = s?.agreed ?? null;
        const locked = c.required && agreed === true;
        const detail = [c.required ? '필수' : '선택', s?.at && agreed !== null ? `${day(s.at)} ${agreed ? '동의' : '미동의'}` : null, locked ? '철회는 탈퇴로' : null]
          .filter(Boolean)
          .join(' · ');
        return (
          <div key={kind} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4">
            <span className="max-w-full">
              {c.href ? (
                <Link href={c.href} className="block text-base font-medium underline-offset-4 hover:underline">
                  {c.title}
                </Link>
              ) : (
                <span className="block text-base font-medium">{c.title}</span>
              )}
              <span className="mt-0.5 block text-label text-ink-2">{detail}</span>
            </span>
            <div className="flex w-full gap-1 rounded-xl bg-muted p-1 sm:w-auto" role="group" aria-label={c.title}>
              {([true, false] as const).map((v) => {
                const on = agreed === v;
                const disabled = busy === kind || !q.data || on || (locked && !v);
                return (
                  <button
                    key={String(v)}
                    type="button"
                    aria-pressed={on}
                    disabled={disabled}
                    onClick={() => set(kind, v)}
                    className={cn(
                      'h-9 flex-1 rounded-lg px-4 text-sm transition-colors sm:flex-none',
                      on ? 'bg-on font-semibold text-ink shadow-lift' : disabled ? 'font-medium text-ink-off' : 'font-medium text-ink-2 hover:text-ink',
                    )}
                  >
                    {v ? '동의' : '미동의'}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );
}
