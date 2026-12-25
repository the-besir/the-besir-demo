import { Badge, Check, ChevronDown, Coins, InboxIcon, MessageReply, Quote, Send, StarFilled, CalendarRange } from '@lite/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AutoDemo } from '@/components/intro/auto-demo';
import { CtaLink } from '@/components/intro/cta';
import { Compare } from '@/components/intro/compare';
import { DeliveryDemo } from '@/components/intro/delivery-demo';
import { Header } from '@/components/intro/header';
import { Hero } from '@/components/intro/hero';
import { Reveal } from '@/components/intro/motion';
import { Price } from '@/components/intro/price';
import { ReportDemo } from '@/components/intro/report-demo';
import { ReviewDemo } from '@/components/intro/review-demo';
import { SalesDemo } from '@/components/intro/sales-demo';
import { CommentDemo, PostDemo } from '@/components/intro/sns-demo';
import { CompanyFooter } from '@/components/legal';
import { Logo } from '@/components/logo';
import { LEGAL_DOCS } from '@/lib/legal';
import { WRAP } from '@/components/intro/wrap';
import './intro.css';

export const metadata: Metadata = {
  title: '더비서 라이트 · 리뷰 답글부터 인스타까지',
  description: '네이버 · 배달앱 리뷰와 인스타 · 스레드 댓글에 더비서가 사장님 말투로 답글을 씁니다. 배달앱 매출도 한곳에서 보세요.',
};

/** 문장 속 칩 */
function Chip({ tone, start, children }: { tone: string; start?: boolean; children: ReactNode }) {
  return <span className={`in-chip ${tone} ${start ? 'at-start' : ''}`}>{children}</span>;
}
const VIOLET = 'bg-brand-soft text-brand-ink';

function Feature({ id, title, body, tags, children }: { id?: string; title: ReactNode; body: string; tags: string[]; children: ReactNode }) {
  return (
    <article id={id} className={`${WRAP} scroll-mt-16 py-16 sm:py-28`}>
      <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] lg:gap-16">
        <Reveal as="h3" className="in-d2">{title}</Reveal>
        <Reveal delay={120} className="lg:pb-2">
          <p className="text-lg font-normal text-ink-2">{body}</p>
          <ul className="mt-5 flex flex-wrap gap-1.5">
            {tags.map((t) => <li key={t} className="in-tag">{t}</li>)}
          </ul>
        </Reveal>
      </div>
      <Reveal delay={160} className="mt-10 sm:mt-16">{children}</Reveal>
    </article>
  );
}

const STEPS = [
  ['가입하기', '카카오나 네이버 계정으로 카드 없이 가입하고, 결제하면 바로 쓸 수 있어요.'],
  ['매장 연결', '스마트플레이스 아이디를 연결하면 관리 중인 매장이 모두 들어와요. 배달앱은 사장님 사이트 아이디로 연결해요.'],
  ['말투 고르기', '네 가지 말투에서 고르고, 직접 쓴 답글을 2~3개 넣으면 더 비슷해져요.'],
] as const;

const MORE: { name: string; body: string; soon?: boolean }[] = [
  { name: '불만 리뷰 알림', body: '별점 3점 이하이거나 부정적인 리뷰가 오면 휴대폰으로 바로 알려 드려요.' },
  { name: '저녁 요약', body: '매일 저녁 8시에 아직 답하지 못한 리뷰가 몇 개인지 알려 드려요.' },
  { name: '여러 매장', body: '매장이 여러 곳이어도 한 계정에서 골라 가며 볼 수 있어요.' },
  { name: '예약 올리기', body: '미리 만들어 둔 글을 정한 날짜와 시간에 올려요.' },
  { name: '많이 팔린 메뉴', body: '배달앱 주문에서 많이 나간 메뉴를 순서대로 보여 드려요.' },
  { name: '포스(POS) 매출', body: '홀 매출도 배달앱 매출과 함께 볼 수 있게 준비하고 있어요.', soon: true },
];

const FAQ = [
  ['답글은 누가 쓰나요?', '더비서가 AI로 초안을 써요. 고른 말투와 직접 쓴 답글을 참고하고, 올릴지 말지는 사장님이 정해요.'],
  ['더비서가 마음대로 답글을 올리나요?', '자동 답글을 켰을 때만, 정한 별점 이상의 좋은 리뷰에 바로 답해요. 불만이나 아쉬운 리뷰는 초안만 써 두고 사장님이 확인한 뒤에 올라가요. 자동 답글은 언제든 끌 수 있어요.'],
  ['답글이 마음에 안 들면요?', '리뷰마다 초안이 3개 나와요. 직접 고치거나, "더 짧게"처럼 부탁해서 다시 쓰게 할 수 있어요.'],
  ['인스타그램 개인 계정도 되나요?', '비즈니스나 크리에이터 계정만 연결할 수 있어요. 인스타 앱의 계정 유형 설정에서 바꿀 수 있어요.'],
  ['해지하면 바로 끊기나요?', '해지해도 다음 결제일까지는 그대로 쓸 수 있어요.'],
] as const;

export default function IntroPage() {
  return (
    <div className="in-page bg-canvas">
      <Header />

      <main>
        <Hero />

        <section className={`${WRAP} py-28 text-center sm:py-44`}>
          <h2 className="in-d1">
            <Reveal as="span" className="block">장사는 사장님이,</Reveal>
            <Reveal as="span" className="block" delay={120}>답글은 더비서가</Reveal>
          </h2>
          <Reveal as="p" delay={200} className="in-lead mx-auto mt-16 max-w-[920px] text-ink-2 text-balance sm:mt-24">
            하루 장사를 마치고 나면 리뷰 볼 힘이 없습니다. 더비서 라이트는{' '}
            <span className="whitespace-nowrap text-ink"><Chip tone="bg-muted text-ink"><StarFilled className="text-star" />새 리뷰</Chip>마다</span> 답글을 써 두고,{' '}
            <span className="whitespace-nowrap text-ink"><Chip tone="bg-muted text-ink"><MessageReply className="text-brand-mark" />댓글</Chip>에도</span> 답하고,{' '}
            가게 소식은 <span className="whitespace-nowrap text-ink"><Chip tone="bg-muted text-ink"><Send className="text-info-mark" />사진 한 장</Chip>으로</span> 올립니다.
          </Reveal>
        </section>

        <section id="review" className="scroll-mt-16">
          <Feature
            title={<>밀린 리뷰에<br /><Chip start tone={VIOLET}><Quote />사장님 말투</Chip>로 답해요</>}
            body="리뷰마다 답글 초안을 3개씩 써 둡니다. 고르거나 고쳐서 누르면 바로 올라가요."
            tags={['초안 3개', '직접 고치기', '다르게 써줘']}
          >
            <ReviewDemo />
          </Feature>
          <Feature
            title={<>좋은 리뷰는 바로<br />아쉬운 리뷰는 <Chip tone="bg-ok-soft text-ok"><Check />확인</Chip> 후에</>}
            body="별점이 높은 리뷰에는 알아서 답하고, 불만이 담긴 리뷰는 사장님이 볼 때까지 올리지 않습니다."
            tags={['별점 기준 고르기', '언제든 끄기']}
          >
            <AutoDemo />
          </Feature>
          <Feature
            id="delivery"
            title={<>배달앱 리뷰도<br /><Chip start tone={VIOLET}><InboxIcon />리뷰함</Chip> 하나로</>}
            body="사장님 사이트를 하나씩 열지 않아도 한곳에서 읽고 답합니다. 답글 쓰는 방법은 네이버와 똑같아요."
            tags={['배달의민족', '쿠팡이츠', '요기요', '배달특급', '땡겨요']}
          >
            <DeliveryDemo />
          </Feature>
        </section>

        <section id="sns" className="scroll-mt-16 bg-block">
          <div className={`${WRAP} pt-24 pb-4 text-center sm:pt-40 sm:pb-8`}>
            <h2 className="in-d1">
              <Reveal as="span" className="block">사진 한 장이면</Reveal>
              <Reveal as="span" className="block" delay={120}>오늘 글 끝</Reveal>
            </h2>
          </div>
          <Feature
            title={<>한 줄만 적으면<br />글은 <Chip tone="bg-brand text-brand-on">3가지</Chip>로 나와요</>}
            body="사진을 고르고 무슨 이야기인지 한 줄만 적으세요. 마음에 드는 글을 골라 인스타와 스레드에 올립니다."
            tags={['피드 · 릴스 · 스토리', '예약 올리기']}
          >
            <PostDemo />
          </Feature>
          <Feature
            title={<>댓글이 달리면<br /><Chip start tone={VIOLET}><MessageReply />답글</Chip>도 써 둡니다</>}
            body="영업시간, 주차, 웨이팅. 자주 받는 질문에 답할 말을 미리 준비해 둡니다."
            tags={['인스타그램', '스레드']}
          >
            <CommentDemo />
          </Feature>
        </section>

        <section id="sales" className="scroll-mt-16">
          <Feature
            title={<>배달앱 매출을<br /><Chip start tone="bg-ok-soft text-ok"><Coins />한 달력</Chip>에 모아요</>}
            body="앱마다 따로 보던 매출을 더비서가 더해 둡니다. 어느 날, 어느 앱에서 많이 팔렸는지 바로 보여요."
            tags={['10분마다 새 주문', '지난 3년치까지', '수수료 · 배달비']}
          >
            <SalesDemo />
          </Feature>
        </section>

        <section id="report" className="scroll-mt-16">
          <Feature
            title={<><Chip start tone="bg-info-soft text-info"><CalendarRange />월요일</Chip> 아침마다<br />손님 목소리를 한눈에</>}
            body="무엇을 칭찬하고 무엇을 아쉬워했는지, 이번 주에 해 볼 일까지 정리해 보내 드려요."
            tags={['월요일 아침 9시', '7 · 30 · 90일로 보기']}
          >
            <ReportDemo />
          </Feature>
        </section>

        <section className={`${WRAP} py-16 sm:py-28`}>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16">
            <Reveal as="h2" className="in-d2">세 단계면<br />시작해요</Reveal>
            <ol>
              {STEPS.map(([t, b], i) => (
                <li key={t} className="border-t border-line first:border-0 lg:first:pt-0">
                  <Reveal delay={i * 80} className="flex gap-6 py-6">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-base font-semibold tabular">{i + 1}</span>
                    <div>
                      <h3 className="text-xl">{t}</h3>
                      <p className="mt-1 text-base font-normal text-ink-2">{b}</p>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={`${WRAP} py-16 sm:py-28`}>
          <Reveal as="h2" className="in-d2">이런 것도<br />챙겨 드려요</Reveal>
          <ul className="mt-10 border-t border-line-strong sm:mt-16">
            {MORE.map((m) => (
              <li key={m.name} className="grid gap-x-8 gap-y-2 border-b border-line py-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-baseline">
                <h3 className="flex items-center gap-2 text-xl">{m.name}{m.soon && <Badge>곧 열려요</Badge>}</h3>
                <p className="max-w-[640px] text-base font-normal text-ink-2">{m.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="price" className={`${WRAP} scroll-mt-16 py-16 sm:py-28`}>
          <Reveal as="h2" className="in-d2 mb-10 sm:mb-16">요금은 하나,<br />모두 제한 없이</Reveal>
          <Price />
        </section>

        <section className={`${WRAP} py-16 sm:py-28`}>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16">
            <Reveal as="h2" className="in-d2">자주 묻는<br />질문</Reveal>
            <div className="border-t border-line-strong">
              {FAQ.map(([q, a]) => (
                <details key={q} className="border-b border-line">
                  <summary className="flex min-h-16 cursor-pointer items-center justify-between gap-4 py-4 text-lg">
                    {q} <ChevronDown className="in-turn size-5 shrink-0 text-ink-2 transition-transform" />
                  </summary>
                  <p className="pb-6 text-base font-normal text-ink-2">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="compare" className={`${WRAP} scroll-mt-16 py-16 sm:py-28`}>
          <Reveal as="h2" className="in-d2">우리 가게엔<br />어떤 더비서일까요?</Reveal>
          <Reveal delay={120} as="p" className="mt-6 max-w-xl text-lg font-normal text-ink-2">
            리뷰 답글과 인스타 글, 매출 보기는 둘 다 해요. 매장을 직접 운영하시면 라이트, 가맹 본사라면 더비서가 맞아요.
          </Reveal>
          <Reveal delay={160} className="mt-10 sm:mt-16"><Compare /></Reveal>
        </section>

        <section className={`${WRAP} py-28 text-center sm:py-44`}>
          <Reveal as="h2" className="in-d1">오늘 리뷰부터<br />맡겨 보세요</Reveal>
          <Reveal delay={140} className="mt-10 flex justify-center sm:mt-14"><CtaLink href="/login">시작하기</CtaLink></Reveal>
        </section>
      </main>

      <footer className="bg-block">
        <div className={`${WRAP} pt-14 pb-10`}>
          <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
            <Logo size={28} />
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {LEGAL_DOCS.map((d) => <li key={d.href}><Link href={d.href} className={d.href === '/privacy' ? 'font-semibold text-ink' : 'text-ink-2 hover:text-ink'}>{d.title}</Link></li>)}
            </ul>
          </div>
          <CompanyFooter className="mt-10 border-t border-line pt-6 text-label font-normal text-ink-2" />
          <p className="mt-4 text-label font-normal text-ink-2">화면 속 매장 · 리뷰 · 숫자는 예시예요. © 2026 더비서</p>
        </div>
      </footer>
    </div>
  );
}
