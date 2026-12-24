'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from './icons';
import { cn, useEscape } from './primitives';

/**
 * 시트: 휴대폰에서는 아래에서 올라오는 시트, 넓은 화면(lg 이상)에서는 가운데 창.
 * full 이면 휴대폰에서 화면 전체(상세 화면처럼).
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
  full,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  full?: boolean;
  className?: string;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEscape(open, onClose);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  if (!open || !mounted) return null;
  const w = size === 'sm' ? 'lg:max-w-sm' : size === 'lg' ? 'lg:max-w-2xl' : 'lg:max-w-lg';
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center lg:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade-in bg-overlay" onClick={onClose} />
      <div
        className={cn(
          'relative flex w-full flex-col bg-card shadow-pop',
          full ? 'h-full animate-sheet-up lg:h-auto lg:max-h-[88vh] lg:animate-pop-in lg:rounded-2xl' : 'max-h-[92vh] animate-sheet-up rounded-t-3xl lg:animate-pop-in lg:rounded-2xl',
          w,
          className,
        )}
      >
        {!full && <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong lg:hidden" />}
        {(title || full) && (
          <div className={cn('lg:px-6 lg:pt-5', full && 'pt-safe')}>
            <div className="flex min-h-14 items-center gap-3 px-4 lg:min-h-10 lg:px-0">
            <h2 className="min-w-0 flex-1 text-xl font-semibold">{title}</h2>
            <button onClick={onClose} className="-mr-3 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-muted lg:-mr-2 lg:size-10" aria-label="닫기">
              <X className="size-5" />
            </button>
            </div>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-1 pb-6 lg:px-6">{children}</div>
        {footer && <div className="bg-card px-4 pt-2 pb-[calc(16px+var(--lite-safe-bottom,env(safe-area-inset-bottom,0px)))] lg:rounded-b-2xl lg:px-6 lg:pb-6">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* ───────── 토스트 ───────── */

type ToastItem = { id: number; text: ReactNode; tone: 'default' | 'ok' | 'bad'; action?: { label: string; onClick: () => void } };
type ToastFn = (text: ReactNode, opts?: { tone?: ToastItem['tone']; action?: ToastItem['action'] }) => void;

const ToastCtx = createContext<ToastFn>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const show = useCallback<ToastFn>((text, opts) => {
    const id = ++seq.current;
    setItems((v) => [...v.slice(-2), { id, text, tone: opts?.tone ?? 'default', action: opts?.action }]);
    setTimeout(() => setItems((v) => v.filter((t) => t.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(92px+var(--lite-safe-bottom,env(safe-area-inset-bottom)))] z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex max-w-md animate-toast-in items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium shadow-pop',
              t.tone === 'bad' ? 'bg-bad-fill text-white' : 'bg-inverse text-inverse-ink',
            )}
          >
            <span className="min-w-0 flex-1">{t.text}</span>
            {t.action && (
              <button className="shrink-0 font-semibold underline underline-offset-4" onClick={t.action.onClick}>
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}
