'use client';

import { clsx, type ClassValue } from 'clsx';
import {
  forwardRef,
  useEffect,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Check, ChevronDown, Loader, StarFilled } from './icons';

export function cn(...v: ClassValue[]) {
  return clsx(v);
}

/* ───────── 버튼 ─────────
 * primary: 포인트 면. 한 화면에 하나 · dark: 검정 면 (목록 줄의 '연결' 같은 작은 강조)
 * secondary: 회색 면 (나머지 전부) · danger: 빨강 면 (지우기 확인 창에서만) · dangerSoft: 회색 면 + 빨간 글자
 * onInverse: 검정 막대 위 흰 버튼 · ghost: 면 없는 글자 버튼
 * 높이는 28(xs) · 32(sm) · 40(md) · 48(lg) 만 쓴다 */

type ButtonVariant = 'primary' | 'dark' | 'secondary' | 'ghost' | 'danger' | 'dangerSoft' | 'onInverse';
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'icon';

const BTN_VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-brand-on hover:bg-brand-hover',
  dark: 'bg-inverse text-inverse-ink hover:opacity-90',
  secondary: 'bg-muted text-ink hover:bg-hover',
  ghost: 'text-ink-2 hover:bg-muted hover:text-ink',
  danger: 'bg-bad-fill text-white hover:opacity-90',
  onInverse: 'bg-inverse-ink text-inverse hover:opacity-90',
  dangerSoft: 'bg-muted text-bad hover:bg-hover',
};
const BTN_SIZE: Record<ButtonSize, string> = {
  // 휴대폰: 보이는 크기보다 누르는 자리를 넓힌다
  xs: 'relative after:absolute after:-inset-2 lg:after:hidden h-7 px-2 text-label gap-1 rounded-lg',
  sm: 'relative after:absolute after:-inset-1.5 lg:after:hidden h-8 px-3 text-label gap-1 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-5 text-base gap-2 rounded-xl',
  icon: 'size-10 rounded-xl',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, block, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center font-medium whitespace-nowrap transition-colors duration-150 select-none',
        disabled && !loading ? 'bg-muted text-ink-off' : BTN_VARIANT[variant],
        BTN_SIZE[size],
        block ? 'w-full min-w-0' : 'shrink-0',
        className,
      )}
      {...rest}
    >
      {loading && <Loader className="size-5 animate-spin" />}
      {children}
    </button>
  );
});

/* ───────── 덩어리 ───────── */

/** 화면을 나누는 덩어리. 휴대폰은 화면 폭 + 회색 띠, PC 는 회색 면. first: 제목 바로 아래 첫 덩어리 (휴대폰 띠 없음) */
export function Card({
  className,
  children,
  as: As = 'section',
  first,
  ...rest
}: { className?: string; children?: ReactNode; as?: 'div' | 'section' | 'article'; first?: boolean } & React.HTMLAttributes<HTMLElement>) {
  return (
    <As className={cn('lt-card min-w-0', first && 'is-first', className)} {...rest}>
      {children}
    </As>
  );
}

export function CardHeader({ title, sub, action, className }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-4 flex items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        {sub && <p className="mt-1 text-label text-ink-2">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/** 여러 개 중 고르는 칸. 고르면 포인트 테두리 + 오른쪽 위 체크 */
export function Pick({ on, className, children, mark = true, ...rest }: { on: boolean; mark?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn(
        'relative min-w-0 rounded-2xl text-left transition-colors disabled:cursor-default disabled:text-ink-off disabled:[&_*]:text-ink-off',
        on ? 'bg-card ring-2 ring-brand-mark ring-inset' : 'bg-tile hover:bg-tile-hover disabled:hover:bg-tile',
        className,
      )}
      {...rest}
    >
      {children}
      {mark && on && (
        <span className="absolute top-3 right-3 flex size-5 items-center justify-center rounded-full bg-brand text-brand-on">
          <Check className="size-4" />
        </span>
      )}
    </button>
  );
}

/** 네모 체크 */
export function CheckBox({ on, className }: { on: boolean; className?: string }) {
  return (
    <span className={cn('flex size-5 shrink-0 items-center justify-center rounded-[6px] transition-colors', on ? 'bg-brand text-brand-on' : 'bg-card ring-[1.5px] ring-line-strong ring-inset', className)}>
      {on && <Check className="size-4" />}
    </span>
  );
}

/* ───────── 이름표 ───────── */

type Tone = 'neutral' | 'brand' | 'ok' | 'warn' | 'bad' | 'info';
const TONE: Record<Tone, string> = {
  neutral: 'bg-muted text-ink-2',
  brand: 'bg-brand-soft text-brand-ink',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-bad-soft text-bad',
  info: 'bg-info-soft text-info',
};
const DOT: Record<Tone, string> = {
  neutral: 'bg-ink-off',
  brand: 'bg-brand',
  ok: 'bg-ok-mark',
  warn: 'bg-warn-mark',
  bad: 'bg-bad-mark',
  info: 'bg-info-mark',
};

export function Badge({ tone = 'neutral', className, children, dot }: { tone?: Tone; className?: string; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cn('inline-flex h-6 shrink-0 items-center gap-1 rounded-[6px] px-2 text-xs font-medium whitespace-nowrap', TONE[tone], className)}>
      {dot && <span className={cn('size-[6px] rounded-full', DOT[tone])} />}
      {children}
    </span>
  );
}

/** 안 읽은 수 · 할 일 수. 메뉴 줄은 옅은 면(soft), 아이콘 위에 얹을 때는 진한 면 */
export function Count({ n, className, soft }: { n: number; className?: string; soft?: boolean }) {
  if (n <= 0) return null;
  return (
    <span className={cn('inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full text-xs tabular', soft ? 'px-2 font-semibold bg-brand-soft text-brand-ink' : 'px-1 font-medium bg-count text-count-ink', className)}>{n > 99 ? '99+' : n}</span>
  );
}

/** 아이콘 칸 40. 할 일 · 바로 가기처럼 종류를 한눈에 가르는 목록에만 */
export function IconTile({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', tone === 'neutral' ? 'bg-hover text-ink' : TONE[tone], className)}>{children}</span>;
}

/* ───────── 별점 ───────── */

export function Stars({ value, size = 16, className }: { value: number | null; size?: number; className?: string }) {
  if (value == null) return null;
  return (
    <span className={cn('inline-flex shrink-0 items-center', className)} role="img" aria-label={`별점 ${value}점`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <StarFilled key={i} size={size} className={i <= Math.round(value) ? 'text-star' : 'text-line-strong'} aria-hidden />
      ))}
    </span>
  );
}

/* ───────── 입력 ─────────
 * 흰 바탕에서는 테두리 없는 회색 면, 덩어리 위에서는 흰 면 + 1px 선(--c-field). 누르면 2px 링 */

const CONTROL = 'w-full min-w-0 rounded-xl bg-field text-ink ring-inset ring-[length:var(--c-field-ring)] ring-line outline-none transition-shadow placeholder:text-ink-3 focus:ring-2 focus:ring-ink disabled:text-ink-3';
const CONTROL_SIZE = { md: 'h-10 px-3 text-sm', lg: 'h-12 px-4 text-base' } as const;

export function Field({ label, hint, error, children, className }: { label?: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block min-w-0', className)}>
      {label && <span className="mb-2 block text-label font-medium text-ink-2">{label}</span>}
      {children}
      {error ? <span className="mt-2 block text-xs text-bad">{error}</span> : hint ? <span className="mt-2 block text-xs text-ink-2">{hint}</span> : null}
    </label>
  );
}

/** Field 와 같은 모양이지만 안에 버튼이 여러 개일 때 (label 이면 첫 버튼이 눌린다) */
export function FieldGroup({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)} role="group" aria-label={label}>
      <span className="mb-2 block text-label font-medium text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-2 block text-xs text-ink-2">{hint}</span>}
    </div>
  );
}

type InputSize = { inputSize?: 'md' | 'lg' };

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & InputSize>(function Input({ className, inputSize = 'lg', ...rest }, ref) {
  return <input ref={ref} className={cn(CONTROL, CONTROL_SIZE[inputSize], className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn(CONTROL, 'block resize-none px-4 py-3 text-base', className)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <span className="relative block">
      <select ref={ref} className={cn(CONTROL, 'h-12 appearance-none pr-10 pl-4 text-base', className)} {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-ink-2" />
    </span>
  );
});

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors after:absolute after:-inset-2 disabled:opacity-40', checked ? 'bg-brand' : 'bg-line-strong')}
    >
      <span className={cn('absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow-lift transition-transform', checked && 'translate-x-5')} />
    </button>
  );
}

/* ───────── 전환 · 칩 ─────────
 * 전환: 회색 길 위에 고른 칸만 흰 면. 칩: 알약, 고르면 검정 면 */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  full,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; count?: number }[];
  className?: string;
  full?: boolean;
}) {
  return (
    <div role="tablist" className={cn('gap-1 rounded-xl bg-muted p-1', full ? 'flex' : 'inline-flex', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex h-9 items-center justify-center gap-1 rounded-lg px-4 text-sm whitespace-nowrap transition-colors',
            full && 'min-w-0 flex-1',
            value === o.value ? 'bg-on font-semibold text-ink shadow-lift' : 'font-medium text-ink-2 hover:text-ink',
          )}
        >
          {o.label}
          {o.count != null && o.count > 0 && <span className="tabular">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-label font-medium whitespace-nowrap transition-colors',
        active ? 'bg-inverse text-inverse-ink' : 'bg-muted text-ink hover:bg-hover',
        className,
      )}
    >
      {children}
    </button>
  );
}

/* ───────── 상태 표시 ───────── */

export function Spinner({ className }: { className?: string }) {
  return <Loader className={cn('size-5 animate-spin text-ink-3', className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-muted', className)} />;
}

export function Empty({ icon, title, sub, action, className }: { icon?: ReactNode; title: ReactNode; sub?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-4 py-12 text-center', className)}>
      {icon && <div className="mb-3 text-ink-3">{icon}</div>}
      <p className="text-base font-semibold text-ink">{title}</p>
      {sub && <p className="mt-1 max-w-xs text-sm text-pretty text-ink-2">{sub}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

const AVATAR = { 32: 'size-8 text-sm', 48: 'size-12 text-lg' } as const;

export function Avatar({ name, src, size = 32, className }: { name: string | null; src?: string | null; size?: keyof typeof AVATAR; className?: string }) {
  const ch = (name ?? '?').trim().slice(0, 1) || '?';
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} className={cn('shrink-0 rounded-full object-cover', AVATAR[size], className)} />
  ) : (
    <span className={cn('flex shrink-0 items-center justify-center rounded-full bg-muted font-medium text-ink-2', AVATAR[size], className)}>{ch}</span>
  );
}

export function Meter({ value, max, tone = 'brand', className }: { value: number; max: number; tone?: 'brand' | 'warn' | 'bad'; className?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const fill = tone === 'bad' ? 'bg-bad-mark' : tone === 'warn' ? 'bg-warn-mark' : 'bg-brand';
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-muted', className)} role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div className={cn('h-full rounded-full transition-all', fill)} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ───────── 키보드 ESC ───────── */

export function useEscape(on: boolean, fn: () => void) {
  useEffect(() => {
    if (!on) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && fn();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [on, fn]);
}

export function useStableId(prefix = 'id') {
  return `${prefix}-${useId().replace(/:/g, '')}`;
}
