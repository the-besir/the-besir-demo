'use client';

/**
 * 앱 틀. 넓은 화면(lg ≥ 1024px): 왼쪽 사이드바 + 위 막대. 휴대폰 · 앱: 위 머리(매장 바꾸기 · 알림) + 아래 탭 5개 (분석은 사이드바 · 홈에서).
 */
import { isPaidPlan, planOf, PLANS, type Store } from '@lite/shared';
import { Avatar, Badge, Button, Sheet, cn } from '@lite/ui';
import { BarChart3, Bell, Check, ChevronDown, ChevronRight, Home, LogOut, MessageCircle, MessageSquareText, Plus, Settings, Sparkles, Store as StoreIcon, SquarePen } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useQuery } from '@/lib/query';
import { Logo } from './logo';

type NavItem = { href: string; label: string; short?: string; icon: typeof Home; badge?: 'review' | 'comment'; desktopOnly?: boolean };

const NAV: NavItem[] = [
  { href: '/', label: '홈', icon: Home },
  { href: '/inbox', label: '리뷰함', short: '리뷰', icon: MessageSquareText, badge: 'review' },
  { href: '/comments', label: '댓글함', short: '댓글', icon: MessageCircle, badge: 'comment' },
  { href: '/posts', label: '게시물', icon: SquarePen },
  { href: '/insights', label: '분석', icon: BarChart3, desktopOnly: true },
  { href: '/settings', label: '설정', icon: Settings },
];

/** 처음 시작 튜토리얼 중에는 홈 · 설정만 보인다 */
function useNav() {
  const { me } = useApp();
  const setup = !me?.setup || me.setup.done;
  return setup ? NAV : NAV.filter((n) => n.href === '/' || n.href === '/settings');
}

function useActive() {
  const path = usePathname();
  return (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(href + '/'));
}

/** 답 안 한 리뷰 · 댓글 수 (메뉴 배지) */
function useTodo() {
  const { storeId, me } = useApp();
  // 결제 전에는 리뷰함이 막혀 있어(402) 묻지 않는다
  const paid = isPaidPlan(me?.subscription?.plan) || me?.role === 'OPERATOR';
  const q = useQuery(storeId && paid ? `inbox:${storeId}:counts` : null, () => api.inbox(storeId!, { status: 'todo' }).then((r) => r.counts), { refreshMs: 30_000 });
  return q.data?.byKind ?? { review: 0, comment: 0 };
}

export function AppShell({ children }: { children: ReactNode }) {
  const [storeSheet, setStoreSheet] = useState(false);
  return (
    <div className="min-h-dvh lg:pl-[248px]">
      <Sidebar onStore={() => setStoreSheet(true)} />
      <MobileHeader onStore={() => setStoreSheet(true)} />
      <main className="mx-auto w-full max-w-[1200px] px-4 pt-2 pb-[calc(96px+var(--lite-safe-bottom,env(safe-area-inset-bottom)))] lg:px-8 lg:pt-8 lg:pb-12">{children}</main>
      <TabBar />
      <StoreSheet open={storeSheet} onClose={() => setStoreSheet(false)} />
    </div>
  );
}

/* ───────── 사이드바 (PC) ───────── */

function Sidebar({ onStore }: { onStore: () => void }) {
  const active = useActive();
  const nav = useNav();
  const todo = useTodo();
  const { store, me } = useApp();
  const router = useRouter();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-line bg-card lg:flex">
      <div className="flex h-16 items-center px-5">
        <Logo />
      </div>
      <div className="px-3">
        <StoreButton store={store} onClick={onStore} className="w-full" />
      </div>
      {(!me?.setup || me.setup.done) && (
        <div className="px-3 pt-4">
          <Button block onClick={() => router.push('/posts/new')}>
            <Sparkles className="size-4" /> AI 게시글 만들기
          </Button>
        </div>
      )}
      <nav className="mt-3 flex flex-col gap-0.5 px-3">
        {nav.map((n) => {
          const on = active(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={cn(
                'flex h-11 items-center gap-3 rounded-xl px-3 text-[14px] font-semibold transition',
                on ? 'bg-brand-soft text-brand-ink' : 'text-ink-2 hover:bg-muted hover:text-ink',
              )}
            >
              <n.icon className="size-[19px]" strokeWidth={on ? 2.4 : 2} />
              <span className="flex-1">{n.label}</span>
              {n.badge && todo[n.badge] > 0 && <span className="min-w-5 rounded-full bg-bad px-1.5 text-center text-[11px] leading-5 font-bold text-white">{todo[n.badge]}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto p-3">
        <PlanCard />
        <div className="mt-3 flex items-center gap-2.5 rounded-xl px-2 py-2">
          <Avatar name={me?.name ?? null} size={32} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold">{me?.name ?? ' '}</p>
            <p className="truncate text-[11px] text-ink-3">{me?.email ?? ''}</p>
          </div>
          <LogoutButton />
        </div>
      </div>
    </aside>
  );
}

function LogoutButton() {
  return (
    <button
      className="flex size-8 items-center justify-center rounded-lg text-ink-3 hover:bg-muted hover:text-ink"
      aria-label="로그아웃"
      onClick={async () => {
        await api.logout();
        location.href = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/login`;
      }}
    >
      <LogOut className="size-4" />
    </button>
  );
}

export function PlanCard({ className }: { className?: string }) {
  const { me } = useApp();
  const sub = me?.subscription;
  if (!sub) return null;
  const plan = planOf(sub.plan);
  return (
    <Link href="/settings/plan" className={cn('block rounded-2xl bg-muted p-3.5 transition hover:bg-hover', className)}>
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-bold">{plan.name}</span>
        {sub.status === 'past_due' ? <Badge tone="bad">결제 실패</Badge> : sub.plan !== 'free' ? <Badge tone="ok">이용 중</Badge> : null}
      </div>
      <p className="mt-1 text-xs text-ink-3">{plan.tagline}</p>
      <p className="mt-2 flex items-center gap-0.5 text-[12px] font-bold text-brand-ink">
        {sub.plan === 'free' ? '결제하고 시작하기' : '요금제 보기'} <ChevronRight className="size-3.5" />
      </p>
    </Link>
  );
}

/* ───────── 휴대폰 머리 · 탭 ───────── */

function MobileHeader({ onStore }: { onStore: () => void }) {
  const { store } = useApp();
  return (
    <header className="pt-safe sticky top-0 z-30 bg-canvas/85 backdrop-blur-xl lg:hidden">
      <div className="flex h-14 items-center gap-2 px-3">
        <StoreButton store={store} onClick={onStore} compact />
        <div className="flex-1" />
        <Link href="/settings/notifications" className="flex size-10 items-center justify-center rounded-full text-ink-2 active:bg-muted" aria-label="알림">
          <Bell className="size-[22px]" />
        </Link>
      </div>
    </header>
  );
}

function TabBar() {
  const active = useActive();
  const nav = useNav();
  const todo = useTodo();
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/92 backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex h-[62px] max-w-lg">
        {nav.filter((n) => !n.desktopOnly).map((n) => {
          const on = active(n.href);
          const count = n.badge ? todo[n.badge] : 0;
          return (
            <Link key={n.href} href={n.href} className="relative flex flex-1 flex-col items-center justify-center gap-1 active:scale-95">
              <n.icon className={cn('size-6 transition', on ? 'text-ink' : 'text-ink-3')} strokeWidth={on ? 2.3 : 1.8} />
              <span className={cn('text-[11px] font-semibold', on ? 'text-ink' : 'text-ink-3')}>{n.short ?? n.label}</span>
              {count > 0 && (
                <span className="absolute top-1.5 left-1/2 ml-1.5 min-w-[18px] rounded-full bg-bad px-1 text-center text-[10px] leading-[18px] font-bold text-white">{count > 99 ? '99+' : count}</span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/* ───────── 매장 ───────── */

function StoreButton({ store, onClick, compact, className }: { store: Store | undefined; onClick: () => void; compact?: boolean; className?: string }) {
  return (
    <button
      onClick={onClick}
      className={cn('flex min-w-0 items-center gap-2.5 rounded-xl text-left transition', compact ? 'h-10 px-2 active:bg-muted' : 'border border-line px-3 py-2.5 hover:bg-muted', className)}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
        <StoreIcon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate font-bold', compact ? 'text-[17px]' : 'text-[14px]')}>{store?.name ?? '매장'}</span>
        {!compact && <span className="block truncate text-[11px] text-ink-3">{store?.address ?? ''}</span>}
      </span>
      <ChevronDown className="size-4 shrink-0 text-ink-3" />
    </button>
  );
}

function StoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { stores, storeId, setStoreId } = useApp();
  const router = useRouter();
  return (
    <Sheet open={open} onClose={onClose} title="매장 선택" size="sm">
      <div className="flex flex-col gap-1">
        {stores.map((s) => (
          <button
            key={s.id}
            onClick={() => {
              setStoreId(s.id);
              onClose();
            }}
            className="flex items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-muted"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-muted">
              <StoreIcon className="size-5 text-ink-2" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{s.name}</span>
              <span className="block truncate text-xs text-ink-3">{s.address}</span>
            </span>
            {s.id === storeId && <Check className="size-5 text-brand" />}
          </button>
        ))}
        <button
          onClick={() => {
            onClose();
            router.push('/onboarding?add=1');
          }}
          className="mt-1 flex items-center gap-3 rounded-xl px-3 py-3 text-left text-brand-ink hover:bg-brand-soft"
        >
          <span className="flex size-10 items-center justify-center rounded-xl border-2 border-dashed border-brand/40">
            <Plus className="size-5" />
          </span>
          <span className="text-[15px] font-semibold">매장 추가</span>
        </button>
      </div>
    </Sheet>
  );
}

/* ───────── 페이지 머리 ───────── */

export function PageHeader({ title, sub, action, back }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; back?: string }) {
  const router = useRouter();
  return (
    <div className="mb-5 flex items-end justify-between gap-3 pt-2 lg:mb-7 lg:pt-0">
      <div className="min-w-0">
        {back && (
          <button onClick={() => router.push(back)} className="mb-1 text-[13px] font-semibold text-ink-3 hover:text-ink">
            ← 뒤로
          </button>
        )}
        <h1 className="text-[26px] leading-tight font-extrabold tracking-tight lg:text-[28px]">{title}</h1>
        {sub && <p className="mt-1 text-sm text-ink-3">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
