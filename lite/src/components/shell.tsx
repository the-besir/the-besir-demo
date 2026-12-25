'use client';

/**
 * 앱 틀. 넓은 화면(lg ≥ 1024px): 왼쪽 사이드바 + 위 막대. 휴대폰 · 앱: 위 머리(매장 바꾸기 · 알림) + 아래 탭 5개 (분석은 홈, 설정은 위 머리에서).
 */
import { isPaidPlan, planOf, type Store } from '@lite/shared';
import { type LiteIcon, Star, ImageIcon, Avatar, Badge, Count, ChevronLeft, Button, Sheet, cn, ChartIcon, Coins, Bell, Check, ChevronDown, ChevronRight, HomeIcon, LogOut, MessageCircle, Plus, Settings, Sparkles, StoreIcon } from '@lite/ui';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useQuery } from '@/lib/query';
import { Logo } from './logo';

type NavItem = { href: string; label: string; short?: string; icon: LiteIcon; badge?: 'review' | 'comment'; /** 휴대폰: 아래 탭 대신 홈(분석) · 위 머리(설정)에서 연다 */ desktopOnly?: boolean };

const NAV: NavItem[] = [
  { href: '/', label: '홈', icon: HomeIcon },
  { href: '/inbox', label: '리뷰함', short: '리뷰', icon: Star, badge: 'review' },
  { href: '/comments', label: '댓글함', short: '댓글', icon: MessageCircle, badge: 'comment' },
  { href: '/posts', label: '게시물', icon: ImageIcon },
  { href: '/sales', label: '매출', icon: Coins },
  { href: '/insights', label: '분석', icon: ChartIcon, desktopOnly: true },
  { href: '/settings', label: '설정', icon: Settings, desktopOnly: true },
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
      <main className="mx-auto w-full max-w-[1200px] px-4 pt-2 pb-[calc(112px+var(--lite-safe-bottom,env(safe-area-inset-bottom,0px)))] lg:px-8 lg:pt-10 lg:pb-20">{children}</main>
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
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col overflow-y-auto bg-canvas px-3 lg:flex">
      <div className="flex h-16 shrink-0 items-center px-3">
        <Logo />
      </div>
      <StoreButton store={store} onClick={onStore} />
      <nav className="mt-4 flex flex-col gap-1">
        {nav.map((n) => {
          const on = active(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              aria-current={on ? 'page' : undefined}
              className={cn('flex h-10 items-center gap-3 rounded-xl px-3 text-base transition-colors', on ? 'bg-muted font-semibold text-ink' : 'font-medium text-ink hover:bg-block')}
            >
              <n.icon className="size-5" />
              <span className="flex-1">{n.label}</span>
              {n.badge && <Count soft n={todo[n.badge]} />}
            </Link>
          );
        })}
      </nav>
      {(!me?.setup || me.setup.done) && (
        <Button variant="secondary" block className="mt-4 shrink-0" onClick={() => router.push('/posts/new')}>
          <Sparkles className="size-5" /> 게시글 만들기
        </Button>
      )}
      <div className="mt-auto pt-6 pb-3">
        <PlanCard />
        <div className="mt-2 flex items-center gap-3 py-2 pl-3">
          <Avatar name={me?.name ?? null} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-label font-medium">{me?.name ?? ' '}</p>
            <p className="truncate text-xs text-ink-2">{me?.email ?? ''}</p>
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
      className="flex size-10 shrink-0 items-center justify-center rounded-xl text-ink-2 hover:bg-muted hover:text-ink"
      aria-label="로그아웃"
      onClick={async () => {
        await api.logout();
        location.href = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/login`;
      }}
    >
      <LogOut className="size-5" />
    </button>
  );
}

export function PlanCard({ className }: { className?: string }) {
  const { me } = useApp();
  const sub = me?.subscription;
  if (!sub) return null;
  const plan = planOf(sub.plan);
  return (
    <Link href="/settings/plan" className={cn('block rounded-2xl bg-block p-4 transition-colors hover:bg-muted', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-sm font-semibold">{plan.name}</span>
        {sub.status === 'past_due' ? <Badge tone="bad">결제 실패</Badge> : sub.plan !== 'free' ? <Badge tone="ok">이용 중</Badge> : null}
      </div>
      <p className="mt-1 text-xs text-ink-2">{plan.tagline}</p>
      <p className="mt-3 flex items-center gap-1 text-label font-medium text-ink">
        {sub.plan === 'free' ? '결제하고 시작하기' : '요금제 보기'} <ChevronRight className="size-4" />
      </p>
    </Link>
  );
}

/* ───────── 휴대폰 머리 · 탭 ───────── */

function MobileHeader({ onStore }: { onStore: () => void }) {
  const { store } = useApp();
  return (
    <header className="pt-safe sticky top-0 z-30 bg-canvas lg:hidden">
      <div className="flex h-14 items-center gap-2 px-4">
        <StoreButton store={store} onClick={onStore} compact />
        <div className="flex-1" />
        <Link href="/settings/notifications" className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink active:bg-muted" aria-label="알림">
          <Bell className="size-5" />
        </Link>
        <Link href="/settings" className="-mr-3 flex size-11 shrink-0 items-center justify-center rounded-full text-ink active:bg-muted" aria-label="설정">
          <Settings className="size-5" />
        </Link>
      </div>
    </header>
  );
}

function TabBar() {
  const active = useActive();
  const nav = useNav();
  const todo = useTodo();
  // 바닥에서 12 띄운 흰 막대. 고른 칸은 회색 면이 아이콘과 이름을 함께 감싼다
  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[calc(76px+var(--lite-safe-bottom,env(safe-area-inset-bottom,0px)))] bg-canvas lg:hidden" />
      <nav className="fixed inset-x-3 bottom-[calc(12px+var(--lite-safe-bottom,env(safe-area-inset-bottom,0px)))] z-40 mx-auto flex h-16 max-w-lg rounded-3xl bg-card p-1 shadow-pop ring-1 ring-line lg:hidden">
        {nav
          .filter((n) => !n.desktopOnly || nav.length < NAV.length)
          .map((n) => {
            const on = active(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={on ? 'page' : undefined}
                className={cn('flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[20px] text-xs transition-colors', on ? 'bg-muted font-semibold text-ink' : 'font-medium text-ink-2')}
              >
                <span className="relative flex h-6 items-center">
                  <n.icon className="size-5" />
                  {n.badge && <Count n={todo[n.badge]} className="absolute -top-1 left-[14px] ring-2 ring-card" />}
                </span>
                {n.short ?? n.label}
              </Link>
            );
          })}
      </nav>
    </>
  );
}

/* ───────── 매장 ───────── */

function StoreButton({ store, onClick, compact }: { store: Store | undefined; onClick: () => void; compact?: boolean }) {
  if (compact)
    return (
      <button onClick={onClick} className="-ml-2 flex h-11 min-w-0 items-center gap-1 rounded-xl px-2 active:bg-muted" aria-label="매장 바꾸기">
        <span className="truncate text-lg font-semibold">{store?.name ?? '매장'}</span>
        <ChevronDown className="size-5 shrink-0 text-ink-2" />
      </button>
    );
  return (
    <button onClick={onClick} className="flex shrink-0 items-center gap-2 rounded-xl bg-block px-3 py-3 text-left transition-colors hover:bg-muted" aria-label="매장 바꾸기">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold">{store?.name ?? '매장'}</span>
        <span className="block truncate text-xs text-ink-2">{store?.address ?? ''}</span>
      </span>
      <ChevronDown className="size-5 shrink-0 text-ink-2" />
    </button>
  );
}

function StoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { stores, storeId, setStoreId } = useApp();
  const router = useRouter();
  return (
    <Sheet open={open} onClose={onClose} title="매장 선택" size="sm">
      <div className="-mx-2 flex flex-col">
        {stores.map((s) => (
          <button
            key={s.id}
            onClick={() => {
              setStoreId(s.id);
              onClose();
            }}
            className="flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-muted"
          >
            <StoreIcon className="size-5 shrink-0 text-ink-2" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-medium">{s.name}</span>
              <span className="block truncate text-label text-ink-2">{s.address}</span>
            </span>
            {s.id === storeId && <Check className="size-5 shrink-0 text-brand-mark" />}
          </button>
        ))}
        <button
          onClick={() => {
            onClose();
            router.push('/onboarding?add=1');
          }}
          className="flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 text-left text-base font-medium hover:bg-muted"
        >
          <Plus className="size-5 shrink-0 text-ink-2" />
          매장 추가
        </button>
      </div>
    </Sheet>
  );
}

/* ───────── 페이지 머리 ───────── */

export function PageHeader({ title, sub, action, back }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; back?: string }) {
  const router = useRouter();
  return (
    <div className="mb-5 pt-2 lg:mb-8 lg:pt-0">
      {back && (
        <button onClick={() => router.push(back)} className="-mt-2 -ml-2 flex h-11 items-center gap-1 rounded-lg pr-3 pl-1 text-label font-medium text-ink-2 hover:text-ink lg:mt-0 lg:mb-1 lg:h-7">
          <ChevronLeft className="size-5" /> 뒤로
        </button>
      )}
      {/* 제목은 줄바꿈하지 않고, 자리가 모자라면 버튼이 아래로 내려간다 */}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="max-w-full">
          <h1 className="text-2xl font-semibold lg:text-3xl">{title}</h1>
          {sub && <p className="mt-1 text-sm text-ink-2">{sub}</p>}
        </div>
        {action}
      </div>
    </div>
  );
}
