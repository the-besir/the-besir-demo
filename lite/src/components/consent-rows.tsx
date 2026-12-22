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
          <div key={kind} className="flex items-center gap-3 px-4 py-3.5">
            <span className="min-w-0 flex-1">
              {c.href ? (
                <Link href={c.href} className="block text-[15px] font-semibold underline-offset-2 hover:underline">
                  {c.title}
                </Link>
              ) : (
                <span className="block text-[15px] font-semibold">{c.title}</span>
              )}
              <span className="block truncate text-[13px] text-ink-3">{detail}</span>
            </span>
            <div className="flex shrink-0 overflow-hidden rounded-lg text-[13px] font-semibold" role="group" aria-label={c.title}>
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
                    className={cn('h-9 px-3.5 transition', on ? 'bg-ink text-card' : 'bg-muted text-ink-3', !on && disabled && 'opacity-50', !disabled && 'active:scale-[0.97]')}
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
