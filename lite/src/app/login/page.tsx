'use client';

import { BrandLogo, Button, ChannelIcon, ChevronLeft, Input, Stars } from '@lite/ui';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { CompanyFooter } from '@/components/legal';
import { Logo } from '@/components/logo';

const ERR: Record<string, string> = {
  cancel: '로그인을 취소했어요.',
  state: '로그인 확인에 실패했어요. 다시 시도해 주세요.',
  server: '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.',
  setup: '이 로그인은 아직 준비 중이에요. 다른 방법으로 시작해 주세요.',
  blocked: '사용할 수 없는 계정이에요. 고객센터로 문의해 주세요.',
  dev: '개발용 로그인이 꺼져 있어요 (server AUTH_DEV=on).',
  password: '아이디 또는 비밀번호가 맞지 않아요.',
  'password-off': '아이디 로그인은 지금 쓸 수 없어요.',
};

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/** 카카오 · 네이버는 서버 쪽 시작 주소(state 쿠키), 애플은 아이폰 앱에서만 */
/** 개발용 로그인은 로컬에서만 (서버도 AUTH_DEV=on 이어야 동작) */
const DEV = false;

// 데모: 어떤 로그인 단추든 바로 홈으로
function go(_p: 'kakao' | 'naver' | 'apple') {
  location.href = `${BASE}/`;
}

/** 아이폰 앱 안인지 (앱이 User-Agent 끝에 "TheBesirLite/1.0.0 iOS" 를 붙인다). 애플 심사 규칙 때문에 아이폰 앱에서만 애플 로그인을 보인다 */
function useIosApp() {
  const [ios, setIos] = useState(false);
  useEffect(() => setIos(/TheBesirLite\/[\d.]+ iOS/.test(navigator.userAgent)), []);
  return ios;
}

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}

function Login() {
  const sp = useSearchParams();
  const err = sp.get('error');
  const [devOpen, setDevOpen] = useState(false);
  const [idOpen, setIdOpen] = useState(sp.get('id') === '1');
  const iosApp = useIosApp();

  return (
    <div className="flex min-h-dvh">
      {/* PC 왼쪽 소개 */}
      <div className="hidden flex-1 flex-col justify-between border-r border-line bg-[#0a0d12] p-12 text-white lg:flex">
        <Link href="/intro" aria-label="더비서 라이트 소개 페이지로" className="inline-flex items-center gap-2 self-start">
          <BrandLogo height={28} />
          <span className="flex h-5 items-center rounded-[6px] bg-[#6838fd] px-2 text-xs font-medium text-white">라이트</span>
        </Link>

        {/* 리뷰 하나에 답글이 달리는 모습 */}
        <div className="w-full max-w-md self-center">
          <div className="rounded-2xl bg-white/10 p-5">
            <div className="flex items-center gap-2">
              <ChannelIcon channel="naver" size={20} />
              <span className="text-sm font-semibold">소담한하루</span>
              <Stars value={5} size={16} />
              <span className="ml-auto text-xs text-white/60">방금 전</span>
            </div>
            <p className="mt-2 text-base">김치찌개가 정말 진해요. 반찬도 깔끔하고 사장님도 친절하세요!</p>
          </div>
          <div className="mt-2 ml-10 rounded-2xl bg-white p-5 text-[#12161c]">
            <p className="text-xs text-[#505966]">AI 가 쓴 답글</p>
            <p className="mt-1 text-base">소담한하루님, 맛있게 드셔 주셔서 감사해요. 다음에 오시면 계란말이도 꼭 챙겨 드릴게요.</p>
            <div className="mt-4 flex h-10 items-center justify-center rounded-xl bg-[#6838fd] text-sm font-medium text-white">네이버에 답글 등록</div>
          </div>
        </div>

        <h2 className="text-3xl font-semibold">
          리뷰 답글은 AI 가,
          <br />
          사장님은 확인만.
        </h2>
      </div>

      {/* 로그인 */}
      <div className="pt-safe pb-safe flex w-full flex-col px-4 lg:w-[480px] lg:px-12">
        {/* 아이폰 앱에는 소개 페이지가 없으므로 웹에서만 */}
        {!iosApp && (
          <Link href="/intro" className="mt-4 flex h-10 items-center gap-1 self-start rounded-xl bg-muted pr-4 pl-3 text-sm font-medium transition-colors hover:bg-hover lg:mt-10">
            <ChevronLeft className="size-4" /> 소개 페이지로
          </Link>
        )}
        <div className="flex flex-1 flex-col lg:justify-center lg:pt-8">
        <div className="flex flex-1 flex-col justify-center lg:flex-none">
          <div className="pt-6 lg:hidden">
            <Link href="/intro" aria-label="더비서 라이트 소개 페이지로"><Logo size={28} /></Link>
          </div>
          <h1 className="mt-8 text-2xl font-semibold lg:mt-0 lg:text-3xl">
            리뷰 답글부터 인스타까지
            <br />
            AI 비서와 함께
          </h1>
          <p className="mt-2 text-base text-ink-2">가입은 카드 없이, 결제하면 바로 시작해요.</p>

          {err && <p className="mt-6 rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">{ERR[err] ?? '로그인하지 못했어요.'}</p>}

          <div className="mt-8 flex flex-col gap-2">
            <>
                <button onClick={() => go('kakao')} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#FEE500] text-base font-medium text-[#191600]">
                  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path fill="#191600" d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.84 5.31 4.6 6.73l-.96 3.53c-.08.31.27.55.53.37l4.2-2.8c.53.06 1.07.1 1.63.1 5.52 0 10-3.58 10-8S17.52 3 12 3z" /></svg>
                  카카오로 시작하기
                </button>
                <button onClick={() => go('naver')} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#03C75A] text-base font-medium text-white">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M3 3h6.2l5.6 8.2V3H21v18h-6.2l-5.6-8.2V21H3z" />
                  </svg>
                  네이버로 시작하기
                </button>
                {iosApp && (
                  <button onClick={() => go('apple')} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-ink text-base font-medium text-card">
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden fill="currentColor"><path d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.45-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.48.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.76 2.27-1.6 2.78-.41 6.9 1.15 9.16.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.4-.92-2.42-3.65zM14.1 5.86c.63-.77 1.06-1.83.94-2.89-.91.04-2.01.61-2.66 1.37-.58.67-1.1 1.76-.96 2.8 1.02.08 2.05-.52 2.68-1.28z" /></svg>
                  Apple로 계속하기
                </button>
                )}
                <button onClick={() => setIdOpen((v) => !v)} className="mt-2 h-11 text-label text-ink-2 underline underline-offset-4">
                  아이디로 로그인
                </button>
                {idOpen && (
                  <form onSubmit={(e) => { e.preventDefault(); go('kakao'); }} className="flex flex-col gap-2">
                    <Input name="id" autoComplete="username" required placeholder="아이디" />
                    <Input name="password" type="password" autoComplete="current-password" required placeholder="비밀번호" />
                    <Button size="lg" variant="dark" type="submit">
                      로그인
                    </Button>
                  </form>
                )}
                {DEV && (
                  <button onClick={() => setDevOpen((v) => !v)} className="mt-2 text-xs text-ink-2">
                    개발용 로그인
                  </button>
                )}
                {DEV && devOpen && (
                  <form method="post" action="/auth/dev" className="flex gap-2">
                    <Input name="email" type="email" required placeholder="email" inputSize="md" />
                    <Button size="md" type="submit">
                      들어가기
                    </Button>
                  </form>
                )}
            </>
          </div>
        </div>
        <p className="pt-10 pb-6 text-center text-xs text-ink-2">
          시작하면 <a href={`${BASE}/terms`} className="underline">이용약관</a>과 <a href={`${BASE}/privacy`} className="underline">개인정보 처리방침</a>에 동의하게 돼요.
          <br />
          <a href={`${BASE}/refund`} className="underline">환불 정책</a> · <a href={`${BASE}/third-party`} className="underline">개인정보 제3자 제공</a>
        </p>
        <CompanyFooter className="border-t border-line pt-4 pb-6 text-xs text-ink-2" />
        </div>
      </div>
    </div>
  );
}
