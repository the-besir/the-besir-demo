'use client';

import { clsx, type ClassValue } from 'clsx';
import { Loader2, Star } from 'lucide-react';
import {
  forwardRef,
  useEffect,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';

export function cn(...v: ClassValue[]) {
  return clsx(v);
}

/* ───────── 버튼 ───────── */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'soft' | 'danger' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const BTN_VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-hover active:scale-[0.98] shadow-sm',
  secondary: 'bg-muted text-ink hover:bg-hover active:scale-[0.98]',
  ghost: 'text-ink-2 hover:bg-muted hover:text-ink',
  soft: 'bg-brand-soft text-brand-ink hover:brightness-95 active:scale-[0.98]',
  danger: 'bg-bad text-white hover:brightness-110 active:scale-[0.98]',
  outline: 'border border-line-strong bg-card text-ink hover:bg-muted active:scale-[0.98]',
};
const BTN_SIZE: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-5 text-[15px] gap-2 rounded-xl',
  icon: 'h-10 w-10 rounded-xl',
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
        'inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition duration-150 select-none disabled:opacity-50 disabled:active:scale-100',
        BTN_VARIANT[variant],
        BTN_SIZE[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
});

/* ───────── 카드 ───────── */

export function Card({ className, children, as: As = 'div', ...rest }: { className?: string; children?: ReactNode; as?: 'div' | 'section' | 'article' } & React.HTMLAttributes<HTMLElement>) {
  return (
    <As className={cn('min-w-0 rounded-2xl bg-card shadow-card', className)} {...rest}>
      {children}
    </As>
  );
}

export function CardHeader({ title, sub, action, className }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-3 px-5 pt-5', className)}>
      <div className="min-w-0">
        <h3 className="text-[15px] font-bold text-ink">{title}</h3>
        {sub && <p className="mt-0.5 text-[13px] text-ink-3">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/* ───────── 배지 ───────── */

type Tone = 'neutral' | 'brand' | 'ok' | 'warn' | 'bad' | 'info';
const TONE: Record<Tone, string> = {
  neutral: 'bg-muted text-ink-2',
  brand: 'bg-brand-soft text-brand-ink',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-bad-soft text-bad',
  info: 'bg-info-soft text-info',
};

export function Badge({ tone = 'neutral', className, children, dot }: { tone?: Tone; className?: string; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cn('inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-semibold whitespace-nowrap', TONE[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/* ───────── 별점 ───────── */

export function Stars({ value, size = 14, className }: { value: number | null; size?: number; className?: string }) {
  if (value == null) return null;
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-label={`별점 ${value}점`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          width={size}
          height={size}
          className={i <= Math.round(value) ? 'fill-[#ffb800] text-[#ffb800]' : 'fill-line text-line'}
          strokeWidth={0}
        />
      ))}
    </span>
  );
}

/* ───────── 입력 ───────── */

export function Field({ label, hint, error, children, className }: { label?: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      {label && <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">{label}</span>}
      {children}
      {error ? <span className="mt-1.5 block text-xs text-bad">{error}</span> : hint ? <span className="mt-1.5 block text-xs text-ink-3">{hint}</span> : null}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'h-12 w-full rounded-xl border border-line bg-card px-4 text-[15px] text-ink placeholder:text-ink-3 transition outline-none focus:border-brand focus:ring-4 focus:ring-brand/10',
        className,
      )}
      {...rest}
    />
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'w-full resize-none rounded-xl border border-line bg-card px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-ink-3 transition outline-none focus:border-brand focus:ring-4 focus:ring-brand/10',
        className,
      )}
      {...rest}
    />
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
      className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-40', checked ? 'bg-brand' : 'bg-line-strong')}
    >
      <span className={cn('absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform', checked && 'translate-x-5')} />
    </button>
  );
}

/* ───────── 세그먼트 · 칩 ───────── */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  size = 'md',
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; count?: number }[];
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div role="tablist" className={cn('inline-flex rounded-xl bg-muted p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-lg font-semibold whitespace-nowrap transition',
            size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]',
            value === o.value ? 'bg-card text-ink shadow-sm' : 'text-ink-3 hover:text-ink-2',
          )}
        >
          {o.label}
          {o.count != null && o.count > 0 && (
            <span className={cn('tabular text-[11px]', value === o.value ? 'text-brand' : 'text-ink-3')}>{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold whitespace-nowrap transition',
        active ? 'border-ink bg-ink text-card' : 'border-line bg-card text-ink-2 hover:border-line-strong',
        className,
      )}
    >
      {children}
    </button>
  );
}

/* ───────── 상태 표시 ───────── */

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-5 animate-spin text-ink-3', className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-muted', className)} />;
}

export function Empty({ icon, title, sub, action, className }: { icon?: ReactNode; title: ReactNode; sub?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      {icon && <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted text-ink-3">{icon}</div>}
      <p className="text-[15px] font-bold text-ink">{title}</p>
      {sub && <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-ink-3">{sub}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Avatar({ name, src, size = 36, className }: { name: string | null; src?: string | null; size?: number; className?: string }) {
  const ch = (name ?? '?').trim().slice(0, 1) || '?';
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} className={cn('shrink-0 rounded-full object-cover', className)} style={{ width: size, height: size }} />
  ) : (
    <span
      className={cn('flex shrink-0 items-center justify-center rounded-full bg-muted font-bold text-ink-2', className)}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {ch}
    </span>
  );
}

export function Meter({ value, max, tone = 'brand', className }: { value: number; max: number; tone?: 'brand' | 'warn' | 'bad'; className?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const fill = tone === 'bad' ? 'bg-bad' : tone === 'warn' ? 'bg-warn' : 'bg-brand';
  const track = tone === 'bad' ? 'bg-bad-soft' : tone === 'warn' ? 'bg-warn-soft' : 'bg-brand-soft';
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full', track, className)} role="meter" aria-valuenow={value} aria-valuemax={max}>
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
