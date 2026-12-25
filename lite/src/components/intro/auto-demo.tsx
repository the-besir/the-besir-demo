'use client';

/** 들어온 리뷰가 '바로 답하기' 와 '사장님 확인' 으로 갈리는 장면 */
import type { ChannelKey } from '@lite/shared';
import { ChannelIcon, cn, Lock, Send, Stars, Switch } from '@lite/ui';
import type { ReactNode } from 'react';
import { useScene } from './motion';
import { Done } from './parts';

type R = [ch: ChannelKey, name: string, star: number, text: string];
const GOOD: R[] = [
  ['naver', '집밥그리움', 5, '엄마가 해준 밥 같아요. 계란말이 꼭 드세요!'],
  ['bm', '성산동김씨', 5, '비 오는 날마다 시켜 먹어요. 된장찌개는 여기가 제일이에요.'],
];
const CARE: R[] = [
  ['naver', '깔끔쟁이', 3, '음식은 괜찮았는데 테이블이 좀 끈적였어요.'],
  ['cpe', '집콕러', 2, '맛은 있는데 계란말이가 빠져서 왔어요.'],
];
// 0 빈 화면 · 1~4 하나씩 도착 · 5 머무름
const TIMES = [700, 1300, 1300, 1300, 1300, 3400];

function Lane({ title, sub, icon, items, from, step, end }: { title: string; sub: string; icon: ReactNode; items: R[]; from: number; step: number; end: ReactNode }) {
  return (
    <div className="rounded-[20px] bg-block p-5 sm:p-6">
      <p className="flex items-center gap-2 text-lg">{icon} {title}</p>
      <p className="mt-1 text-sm text-ink-2">{sub}</p>
      <ul className="mt-5 flex flex-col gap-2">
        {items.map(([ch, n, s, t], i) => {
          const on = step >= from + i * 2;
          return (
            <li key={n} className={cn('rounded-2xl bg-card p-4', on ? 'in-pop' : 'invisible')}>
              <p className="flex items-center gap-2 text-label font-semibold"><ChannelIcon channel={ch} size={20} /> {n} <Stars value={s} size={14} /></p>
              <p className="mt-1 text-sm">{t}</p>
              <p className="mt-3 flex min-h-5 items-center">{end}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AutoDemo() {
  const { ref, step } = useScene(TIMES, 5);
  return (
    <div ref={ref} role="img" aria-label="별점 4점 이상 좋은 리뷰는 바로 답글이 달리고, 아쉬운 리뷰는 사장님 확인을 기다리는 화면" className="in-window p-3 sm:p-4">
      <div aria-hidden>
        <div className="flex items-center gap-4 px-2 pt-2 pb-5 sm:px-3">
          <div className="min-w-0 flex-1">
            <p className="text-lg">좋은 리뷰 자동 답글</p>
            <p className="text-sm text-ink-2">별점 4점 이상 · 리뷰가 오면 바로</p>
          </div>
          <span inert><Switch checked onChange={() => {}} label="자동 답글" /></span>
        </div>
        <div className="grid gap-3 md:grid-cols-2 sm:gap-4">
          <Lane title="바로 답해요" sub="고른 말투로 알아서 달아요" icon={<Send className="size-5 text-brand-mark" />} items={GOOD} from={1} step={step} end={<Done>답글을 달았어요</Done>} />
          <Lane title="사장님을 기다려요" sub="초안만 써 두고 먼저 알려 드려요" icon={<Lock className="size-5 text-ink-2" />} items={CARE} from={2} step={step} end={<span className="text-label text-ink-2">초안 3개 준비됨</span>} />
        </div>
      </div>
    </div>
  );
}
