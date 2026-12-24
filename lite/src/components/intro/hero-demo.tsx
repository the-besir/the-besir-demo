'use client';

/** 첫 화면의 제품 화면: 홈에서 '긍정 리뷰 한 번에' 가 끝나면서 답할 개수가 줄어든다 */
import { Badge, BellRing, ChannelIcon, ChevronRight, cn, Check, Heart, HomeIcon, ImageIcon, ImagePlus, IconTile, ChartIcon, MessageCircle, MessageReply, Sparkles, Sparkline, Star, Stars } from '@lite/ui';
import Image from 'next/image';
import kukbap from '@/app/intro/img/dish-0.webp';
import { Logo } from '@/components/logo';
import { useScene } from './motion';
import { Btn, STORE } from './parts';

// 0 처음 · 1 등록 누름 · 2 등록 중 · 3 끝
const TIMES = [2200, 500, 1500, 4600];
const NAV = [
  ['홈', HomeIcon], ['리뷰함', Star], ['댓글함', MessageCircle], ['게시물', ImageIcon], ['분석', ChartIcon],
] as const;
const WEEK = [4, 6, 2, 7, 5, 8, 6];

const FIRST = [
  ['맛집탐방러', 2, '고기는 맛있는데 주문하고 40분 넘게 기다렸어요.'],
  ['깔끔쟁이', 3, '음식은 괜찮았는데 테이블이 좀 끈적였어요.'],
] as const;

function Side() {
  return (
    <div className="hidden w-52 shrink-0 flex-col p-5 lg:flex">
      <Logo size={24} />
      <div className="mt-5 rounded-2xl bg-block px-4 py-3">
        <p className="text-label font-semibold">{STORE}</p>
      </div>
      <ul className="mt-4 flex flex-col gap-1">
        {NAV.map(([n, I], i) => (
          <li key={n} className={cn('flex h-10 items-center gap-3 rounded-xl px-3 text-sm', i === 0 ? 'bg-muted font-semibold' : 'font-medium')}>
            <I className="size-5" /> {n}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Todo({ tone, icon, title, end }: { tone: 'bad' | 'brand' | 'info' | 'ok'; icon: React.ReactNode; title: React.ReactNode; end?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 border-t border-line py-3 first:border-0">
      <IconTile tone={tone}>{icon}</IconTile>
      <p className="min-w-0 flex-1 text-sm font-semibold">{title}</p>
      {end ?? <ChevronRight className="size-5 text-ink-2" />}
    </li>
  );
}

function Todos({ step }: { step: number }) {
  const done = step === 3;
  return (
    <ul>
      <Todo
        tone={done ? 'ok' : 'brand'}
        icon={done ? <Check className="size-5" /> : <Sparkles className="size-5" />}
        title={done ? '답글 2개를 등록했어요' : '답글 2개가 준비됐어요'}
        end={done ? <span /> : <span className="hidden sm:block"><Btn tone={step === 2 ? 'off' : 'brand'} press={step === 1}>{step === 2 ? '등록 중' : '한 번에 등록'}</Btn></span>}
      />
      <Todo tone="bad" icon={<MessageReply className="size-5" />} title="불만 리뷰 2개에 답해 주세요" />
      <Todo tone="info" icon={<ImagePlus className="size-5" />} title="이번 주 게시물을 올려 보세요" />
    </ul>
  );
}

function Total({ step }: { step: number }) {
  const n = step === 3 ? 5 : 7;
  return (
    <div>
      <p className="text-label text-ink-2">답할 리뷰 · 댓글</p>
      <p className="mt-1 flex items-baseline gap-1">
        <span key={n} className="in-pop text-4xl tabular">{n}</span>
        <span className="text-lg">개</span>
      </p>
      <dl className="mt-3 text-sm">
        {[['리뷰', n - 2], ['댓글', 2]].map(([k, v]) => (
          <div key={k} className="flex justify-between border-t border-line py-2">
            <dt className="text-ink-2">{k}</dt>
            <dd className="font-semibold tabular">{v}개</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const LABEL = '더비서 라이트 홈 화면. 준비된 답글을 한 번에 등록하면 답할 개수가 7개에서 5개로 줄어든다';

export function HeroWindow({ className }: { className?: string }) {
  const { ref, step } = useScene(TIMES, 3);
  return (
    <div ref={ref} role="img" aria-label={LABEL} className={cn('in-window min-h-svh overflow-hidden', className)}>
      <div aria-hidden className="flex">
        <Side />
        <div className="min-w-0 flex-1 p-5 sm:p-8">
          <p className="text-2xl">좋은 아침이에요, 사장님</p>
          <div className="lt-box mt-5 grid gap-6 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-8 sm:p-6">
            <Total step={step} />
            <div>
              <p className="text-base font-semibold">오늘 할 일</p>
              <Todos step={step} />
            </div>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)]">
            <Stat label="별점" value="4.58" trend={[4.4, 4.45, 4.42, 4.5, 4.52, 4.58]} />
            <Stat label="새 리뷰" value="38" trend={[4, 6, 2, 7, 5, 8, 6]} />
            <div className="hidden flex-col rounded-2xl bg-block p-5 sm:flex">
              <p className="text-label text-ink-2">이번 주 리뷰</p>
              <div className="mt-2 flex min-h-20 flex-1 items-end gap-3">
                {WEEK.map((v, i) => (
                  <span key={i} className="flex-1 rounded-t-[4px]" style={{ height: v * 10, background: i === 6 ? 'var(--c-viz-1)' : 'var(--c-viz-1-soft)' }} />
                ))}
              </div>
            </div>
          </div>
          <div className="mt-3 rounded-2xl bg-block p-5">
            <p className="text-lg">먼저 답하면 좋은 리뷰</p>
            <ul className="mt-2">
              {FIRST.map(([n, star, t]) => (
                <li key={n} className="flex items-start gap-3 border-t border-line py-4 first:border-0">
                  <ChannelIcon channel="naver" size={24} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-semibold">{n} <Stars value={star} size={14} /></p>
                    <p className="mt-1 text-sm">{t}</p>
                  </div>
                  <Badge tone="bad" dot>부정</Badge>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, trend }: { label: string; value: string; trend: number[] }) {
  return (
    <div className="rounded-2xl bg-block p-5">
      <p className="text-label text-ink-2">{label}</p>
      <p className="mt-1 text-3xl tabular">{value}</p>
      <Sparkline className="mt-2" data={trend} />
    </div>
  );
}

/** 제품 화면 둘레에 떠 있는 카드. 넓고 높은 화면에서만 보인다 */
function Float({ className, late, children }: { className: string; late?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn('in-float absolute hidden rounded-[20px] bg-card p-4 lg:block', late && 'is-late', className)}>
      {children}
    </div>
  );
}

export function HeroFloats() {
  return (
    <div aria-hidden className="in-floats">
      <Float className="top-6 -right-4 min-w-[232px] xl:-right-10 min-[1440px]:-right-20">
        <div className="flex items-center gap-3">
          <IconTile tone="bad"><BellRing className="size-5" /></IconTile>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">불만 리뷰가 왔어요</p>
          </div>
        </div>
      </Float>
      <Float late className="top-[min(296px,calc(100svh-484px))] -left-4 w-[280px] xl:-left-14 min-[1440px]:-left-24">
        <p className="flex items-center gap-2 text-label font-semibold">
          <ChannelIcon channel="naver" size={20} /> <Stars value={5} size={14} />
        </p>
        <p className="mt-2 text-sm">된장찌개가 진짜 집밥 맛이에요!</p>
        <div className="mt-3 rounded-xl bg-brand-soft p-3">
          <p className="flex items-center gap-1 text-label font-semibold text-brand-ink"><Sparkles className="size-4" /> AI 답글</p>
          <p className="mt-1 text-sm">매일 아침 직접 만들어요. 또 뵐게요 😊</p>
        </div>
      </Float>
      <Float late className="top-[min(340px,calc(100svh-524px))] -right-4 w-[232px] xl:-right-14 min-[1440px]:-right-32">
        <p className="flex items-center gap-2 text-label font-semibold"><ChannelIcon channel="ig" size={20} /> 인스타에 올렸어요</p>
        <Image src={kukbap} alt="" priority className="mt-3 aspect-[5/4] w-full rounded-xl object-cover" />
        <p className="mt-3 flex items-center gap-3 text-label text-ink-2 tabular">
          <span className="flex items-center gap-1"><Heart className="size-4" /> 128</span>
          <span className="flex items-center gap-1"><MessageCircle className="size-4" /> 14</span>
        </p>
      </Float>
    </div>
  );
}
