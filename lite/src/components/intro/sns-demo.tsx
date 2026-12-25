'use client';

/** 게시글 만들기 · 댓글 답하기 장면 */
import { Bookmark, ChannelIcon, Check, cn, Heart, MessageCircle, Send, Sparkles } from '@lite/ui';
import Image from 'next/image';
import kukbap from '@/app/intro/img/dish-0.webp';
import soondae from '@/app/intro/img/dish-2.webp';
import { useScene, useTyped } from './motion';
import { Btn, Done, Phone, STORE } from './parts';

const MEMO = '오늘부터 얼큰 돼지국밥 시작';
const TEXTS = [
  ['친근하게', '드디어 나왔어요, 얼큰 돼지국밥! 아침부터 푹 끓인 국물에 고기를 듬뿍 올렸어요. 추운 날 한 그릇 하러 오세요.'],
  ['짧게', '얼큰 돼지국밥, 오늘부터 시작합니다.'],
  ['이야기로', '두 달 동안 간을 맞췄습니다. 이제 자신 있게 내어 드려요. 얼큰 돼지국밥이에요.'],
] as const;
// 0 사진만 · 1 메모 입력 · 2 글 쓰는 중 · 3 세 가지 · 4 첫 번째 고름 · 5 올림
const TIMES = [900, 1900, 1200, 1800, 1500, 3800];

export function PostDemo() {
  const { ref, step } = useScene(TIMES, 5);
  const memo = useTyped(MEMO, step === 1, step > 1, 80);
  const ready = step >= 3;
  const picked = step >= 4;
  const up = step === 5;
  return (
    <div ref={ref} role="img" aria-label="사진과 한 줄 메모로 더비서가 글 세 가지를 쓰고, 고른 글이 인스타그램에 올라가는 화면" className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
      <div aria-hidden className="in-window p-3 sm:p-4">
        <div className="rounded-[20px] bg-block p-5 sm:p-8">
          <div className="flex gap-4">
            <Image src={kukbap} alt="" className="size-24 shrink-0 rounded-2xl object-cover sm:size-32" />
            <div className="min-w-0 flex-1">
              <p className="text-label text-ink-2">무엇에 대한 글인가요?</p>
              <p className={cn('mt-2 flex min-h-12 items-center rounded-xl bg-card px-4 py-3 text-base ring-1 ring-line ring-inset', step === 1 && 'in-caret')}>{memo}</p>
            </div>
          </div>
          <p className="mt-6 flex items-center gap-1 text-label font-semibold">
            <Sparkles className="size-4 text-brand-mark" /> {step === 2 ? '더비서가 쓰고 있어요' : '더비서가 쓴 글 3가지'}
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {TEXTS.map(([n, t], i) => (
              <li key={n} className={cn('relative rounded-2xl bg-card p-4 transition-shadow duration-300 ring-inset', picked && i === 0 && 'ring-2 ring-brand-mark')}>
                {picked && i === 0 && <span className="in-pop absolute top-3 right-3 flex size-5 items-center justify-center rounded-full bg-brand text-brand-on"><Check className="size-3" /></span>}
                <p className="text-label font-semibold">{n}</p>
                <div className="relative mt-1 text-sm">
                  <p className={cn(ready ? 'in-pop' : 'invisible')}>{t}</p>
                  {!ready && <span className={cn('absolute inset-x-0 top-1 h-4 rounded-lg bg-muted', step === 2 && 'animate-pulse')} />}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex h-10 items-center gap-3">
            {up ? <Done>인스타그램에 올렸어요</Done> : (
              <>
                <Btn tone={picked ? 'brand' : 'off'}>지금 올리기</Btn>
                <Btn tone={picked ? 'gray' : 'off'}>예약하기</Btn>
              </>
            )}
          </div>
        </div>
      </div>
      <div aria-hidden className="mx-auto w-[300px] max-w-full">
        <Phone>
          <div className="flex items-center gap-3 px-4 pb-3">
            <ChannelIcon channel="ig" size={32} />
            <div>
              <p className="text-label font-semibold">ongi.yeonnam</p>
              <p className="text-xs text-ink-2">{STORE}</p>
            </div>
          </div>
          <div className="relative aspect-square bg-muted">
            <Image src={kukbap} alt="" className={cn('size-full object-cover transition-opacity duration-700', up ? 'opacity-100' : 'opacity-40')} />
          </div>
          <div className="flex items-center gap-4 px-4 pt-3">
            <Heart className="size-6" /> <MessageCircle className="size-6" /> <Send className="size-6" /> <Bookmark className="ml-auto size-6" />
          </div>
          <div className="h-40 px-4 pt-3 text-label font-normal">
            {picked ? <p key="t" className="in-pop"><b>ongi.yeonnam</b> {TEXTS[0][1]}</p> : <p className="text-ink-2">고른 글이 여기 보여요</p>}
          </div>
        </Phone>
      </div>
    </div>
  );
}

const TALK = [
  { ch: 'ig', who: 'foodie.seoul', q: '여기 웨이팅 몇 시쯤 덜해요?? 주말에 가 보려구요', a: '평일 오후 2~5시가 가장 여유로워요! 주말은 오픈 직후를 추천드려요 😊' },
  { ch: 'th', who: 'mapo.eats', q: '비 오는 날 순대국은 못 참지…', a: '오늘도 든든하게 끓여 두었어요. 비 조심히 오세요!' },
  { ch: 'ig', who: 'yoon_daily', q: '사장님 여기 주차 가능한가요?', a: '가게 앞은 어렵고, 걸어서 3분 거리 공영주차장을 추천드려요!' },
] as const;
// 0 · 1 · 2 답글이 하나씩, 3 머무름
const TALK_TIMES = [1300, 1500, 1500, 3800];

export function CommentDemo() {
  const { ref, step } = useScene(TALK_TIMES, 3);
  return (
    <div ref={ref} role="img" aria-label="인스타그램과 스레드 댓글마다 답글 초안이 차례로 준비되는 화면" className="in-window p-3 sm:p-4">
      <div aria-hidden className="grid overflow-hidden rounded-[20px] bg-block lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="relative h-56 lg:h-auto">
          <Image src={soondae} alt="" className="absolute inset-0 size-full object-cover" />
        </div>
        <ul className="flex flex-col gap-6 p-5 sm:p-8">
          {TALK.map((t, i) => {
            const on = step > i;
            return (
              <li key={t.who} className="flex gap-3">
                <ChannelIcon channel={t.ch} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="text-label font-semibold">{t.who}</p>
                  <p className="mt-1 text-base font-normal">{t.q}</p>
                  <div className={cn('mt-3 rounded-2xl bg-card p-4', on ? 'in-pop' : 'invisible')}>
                    <p className="flex items-center gap-1 text-label font-semibold"><Sparkles className="size-4 text-brand-mark" /> 더비서 답글</p>
                    <p className="mt-1 text-sm">{t.a}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
