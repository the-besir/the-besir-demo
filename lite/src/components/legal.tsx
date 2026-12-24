/** 약관 문서 틀. 로그인 없이 열린다 (proxy 제외 목록) */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { COMPANY, EFFECTIVE, LEGAL_DOCS } from '@/lib/legal';

export function LegalPage({ title, path, intro, children }: { title: string; path: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="pt-safe pb-safe mx-auto max-w-3xl px-4 py-8 lg:py-16">
      <nav className="scrollbar-none -mx-4 mb-8 flex gap-2 overflow-x-auto px-4" aria-label="약관">
        {LEGAL_DOCS.map((d) => (
          <Link
            key={d.href}
            href={d.href}
            aria-current={d.href === path ? 'page' : undefined}
            className={`flex h-9 shrink-0 items-center rounded-full px-4 text-label font-medium ${d.href === path ? 'bg-inverse text-inverse-ink' : 'bg-muted text-ink'}`}
          >
            {d.title}
          </Link>
        ))}
      </nav>
      <h1 className="text-2xl font-semibold lg:text-3xl">{title}</h1>
      <p className="mt-2 text-label text-ink-2">시행일 {EFFECTIVE}</p>
      {intro && <div className="mt-6 text-base text-ink-2">{intro}</div>}
      <div className="mt-8 flex flex-col gap-10">{children}</div>
      <CompanyFooter />
    </div>
  );
}

export function Article({ n, title, children }: { n?: number; title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold">{n != null ? `제${n}조 (${title})` : title}</h2>
      <div className="mt-3 flex flex-col gap-3 text-base font-normal text-ink">{children}</div>
    </section>
  );
}

export function Ol({ children }: { children: ReactNode }) {
  return <ol className="flex list-decimal flex-col gap-2 pl-5 marker:text-ink-2">{children}</ol>;
}

export function Ul({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-ink-2">{children}</ul>;
}

export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <table className="w-full min-w-[560px] border-collapse text-left text-sm">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} className="border-b border-line px-3 py-3 text-label font-medium text-ink">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, k) => (
                <td key={k} className="border-b border-line px-3 py-3 align-top text-ink">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 아직 안 채운 회사 정보 · 업체 정보 */
export function Fill({ v, label }: { v: string | null | undefined; label: string }) {
  if (v) return <>{v}</>;
  return <mark className="rounded-[6px] bg-warn-soft px-1 text-warn">[{label}]</mark>;
}

export function CompanyFooter({ className }: { className?: string }) {
  const c = COMPANY;
  return (
    <footer className={className ?? 'mt-14 border-t border-line pt-6 text-xs text-ink-2'}>
      <p>
        상호 <Fill v={c.name} label="상호" /> · 대표자 <Fill v={c.ceo} label="대표자" /> · 사업자등록번호 <Fill v={c.bizNo} label="사업자등록번호" />
      </p>
      <p>
        주소 <Fill v={c.address} label="주소" />
      </p>
      <p>
        고객센터 <Fill v={c.phone} label="전화" /> · <Fill v={c.email} label="이메일" />
      </p>
    </footer>
  );
}
