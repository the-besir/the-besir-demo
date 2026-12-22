'use client';

import { Button, Input, BrandLogo } from '@lite/ui';
import { MessageSquareHeart, Sparkles, Wand2 } from 'lucide-react';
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
      <div className="relative hidden flex-1 overflow-hidden bg-[#14122b] p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -top-32 -right-32 size-[520px] rounded-full bg-brand/40 blur-[120px]" />
        <div className="absolute bottom-0 left-0 size-[380px] rounded-full bg-[#8b5cf6]/30 blur-[100px]" />
        <div className="relative">
          <span className="inline-flex items-center gap-2 text-white">
            <BrandLogo height={28} />
            <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[11px] font-bold">라이트</span>
          </span>
        </div>
        <div className="relative mt-auto max-w-lg">
          <h2 className="text-[40px] leading-[1.2] font-extrabold tracking-tight">
            리뷰 답글은 AI 가,
            <br />
            사장님은 확인만.
          </h2>
          <ul className="mt-8 flex flex-col gap-4 text-[15px] text-white/80">
            <li className="flex items-center gap-3"><MessageSquareHeart className="size-5 text-[#a9a2ff]" /> 네이버 · 인스타 · 스레드 리뷰와 댓글을 한곳에서</li>
            <li className="flex items-center gap-3"><Sparkles className="size-5 text-[#a9a2ff]" /> 사장님 말투로 쓴 답글 초안 3개, 눌러서 등록</li>
            <li className="flex items-center gap-3"><Wand2 className="size-5 text-[#a9a2ff]" /> 사진 한 장으로 인스타 게시글까지</li>
          </ul>
        </div>
      </div>

      {/* 로그인 */}
      <div className="pt-safe pb-safe flex w-full flex-col px-6 lg:w-[480px] lg:justify-center lg:px-12">
        <div className="flex flex-1 flex-col justify-center lg:flex-none">
          <div className="lg:hidden">
            <Logo size={32} />
          </div>
          <h1 className="mt-8 text-[28px] leading-tight font-extrabold tracking-tight lg:mt-0">
            리뷰 답글부터 인스타까지
            <br />
            AI 비서와 함께
          </h1>
          <p className="mt-2 text-[15px] text-ink-3">가입은 카드 없이, 결제하면 바로 시작해요.</p>

          {err && <p className="mt-5 rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">{ERR[err] ?? '로그인하지 못했어요.'}</p>}

          <div className="mt-8 flex flex-col gap-2.5">
            <>
                <button onClick={() => go('kakao')} className="flex h-[52px] items-center justify-center gap-2 rounded-xl bg-[#FEE500] text-[15px] font-bold text-[#191600] active:scale-[0.98]">
                  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path fill="#191600" d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.84 5.31 4.6 6.73l-.96 3.53c-.08.31.27.55.53.37l4.2-2.8c.53.06 1.07.1 1.63.1 5.52 0 10-3.58 10-8S17.52 3 12 3z" /></svg>
                  카카오로 시작하기
                </button>
                <button onClick={() => go('naver')} className="flex h-[52px] items-center justify-center gap-2 rounded-xl bg-[#03C75A] text-[15px] font-bold text-white active:scale-[0.98]">
                  <span className="text-[17px] font-black">N</span>
                  네이버로 시작하기
                </button>
                {iosApp && (
                  <button onClick={() => go('apple')} className="flex h-[52px] items-center justify-center gap-2 rounded-xl bg-ink text-[15px] font-bold text-card active:scale-[0.98]">
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden fill="currentColor"><path d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.45-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.48.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.76 2.27-1.6 2.78-.41 6.9 1.15 9.16.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.4-.92-2.42-3.65zM14.1 5.86c.63-.77 1.06-1.83.94-2.89-.91.04-2.01.61-2.66 1.37-.58.67-1.1 1.76-.96 2.8 1.02.08 2.05-.52 2.68-1.28z" /></svg>
                  Apple로 계속하기
                </button>
                )}
                <button onClick={() => setIdOpen((v) => !v)} className="mt-2 text-[13px] text-ink-3 underline underline-offset-2">
                  아이디로 로그인
                </button>
                {idOpen && (
                  <form onSubmit={(e) => { e.preventDefault(); go('kakao'); }} className="flex flex-col gap-2">
                    <Input name="id" autoComplete="username" required placeholder="아이디" className="h-12" />
                    <Input name="password" type="password" autoComplete="current-password" required placeholder="비밀번호" className="h-12" />
                    <Button size="lg" type="submit">
                      로그인
                    </Button>
                  </form>
                )}
                {DEV && (
                  <button onClick={() => setDevOpen((v) => !v)} className="mt-2 text-xs text-ink-3">
                    개발용 로그인
                  </button>
                )}
                {DEV && devOpen && (
                  <form method="post" action="/auth/dev" className="flex gap-2">
                    <Input name="email" type="email" required placeholder="email" className="h-10 text-sm" />
                    <Button size="md" type="submit">
                      들어가기
                    </Button>
                  </form>
                )}
            </>
          </div>
        </div>
        <p className="py-6 text-center text-xs leading-relaxed text-ink-3">
          시작하면 <a href={`${BASE}/terms`} className="underline">이용약관</a>과 <a href={`${BASE}/privacy`} className="underline">개인정보 처리방침</a>에 동의하게 돼요.
          <br />
          <a href={`${BASE}/refund`} className="underline">환불 정책</a> · <a href={`${BASE}/third-party`} className="underline">개인정보 제3자 제공</a>
        </p>
        <CompanyFooter className="border-t border-line pt-4 pb-6 text-[11px] leading-relaxed text-ink-3" />
      </div>
    </div>
  );
}
