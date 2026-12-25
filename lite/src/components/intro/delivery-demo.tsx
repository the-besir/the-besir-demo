'use client';

/** 채널마다 온 리뷰가 한 줄로 모이고, 차례로 답글이 달리는 장면 */
import { CHANNELS, type ChannelKey } from '@lite/shared';
import { ChannelIcon, cn, Sparkles, Stars } from '@lite/ui';
import { useScene } from './motion';
import { Btn, Done } from './parts';

type R = [ch: ChannelKey, name: string, star: number, menu: string, text: string, reply: string];
const LIST: R[] = [
  ['bm', '연남야식단', 5, '돼지고기 김치찌개', '국물이 하나도 안 새고 뜨끈하게 왔어요.', '국물은 두 번 싸서 보내고 있어요. 다음에도 뜨끈하게 보내 드릴게요!'],
  ['cpe', '집콕러', 4, '제육볶음 정식', '맛있는데 밥이 조금 더 많으면 좋겠어요.', '밥 많이 원하시면 요청란에 적어 주세요. 넉넉히 담아 드릴게요 😊'],
  ['ygy', '배고픈오후', 5, '된장찌개', '집에서 끓인 것보다 맛있네요. 또 시킬게요.', '집밥 같다는 말씀이 제일 반가워요. 또 뵐게요!'],
];
// 0 빈 화면 · 1~3 하나씩 도착 · 4~6 하나씩 등록 · 7 머무름
const TIMES = [600, 1000, 1000, 1500, 900, 900, 900, 3600];

export function DeliveryDemo() {
  const { ref, step } = useScene(TIMES, 7);
  return (
    <div ref={ref} role="img" aria-label="배달의민족, 쿠팡이츠, 요기요에서 온 리뷰가 한 화면에 모이고 각각 답글이 등록되는 화면" className="in-window p-3 sm:p-4">
      <ul aria-hidden className="grid gap-3 sm:gap-4 lg:grid-cols-3">
        {LIST.map(([ch, name, star, menu, text, reply], i) => {
          const done = step >= 4 + i;
          return (
            <li key={ch} className={cn('flex flex-col rounded-[20px] bg-block p-5 sm:p-6', step > i ? 'in-pop' : 'invisible')}>
              <div className="flex items-center gap-3">
                <ChannelIcon channel={ch} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-base font-semibold">{name} <Stars value={star} size={14} /></p>
                  <p className="text-label font-normal text-ink-2">{menu}</p>
                </div>
              </div>
              <p className="mt-4 text-base font-normal">{text}</p>
              <div className="lt-tile mt-5 flex flex-1 flex-col rounded-2xl bg-card p-4">
                <p className="flex items-center gap-1 text-label font-semibold"><Sparkles className="size-4 text-brand-mark" /> {done ? '등록한 답글' : '더비서 답글'}</p>
                <p className="mt-2 mb-4 text-sm">{reply}</p>
                <div className="mt-auto flex h-10 items-center">
                  {done ? <Done>{CHANNELS[ch].short}에 등록했어요</Done> : <Btn tone="dark" press={step === 3 + i && step > 3}>{CHANNELS[ch].short}에 등록</Btn>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
