'use client';

/**
 * 비밀번호로 연결하는 채널(네이버 · 배달앱 · POS): 아이디 · 비번 → 맥미니가 로그인 → 추가 인증(앱에서 답) → 연결됨.
 * 인스타 · 스레드는 이 시트가 아니라 OAuth 로 간다.
 */
import { CHANNELS, hasDeliverySales, type ChannelKey, type Connection } from '@lite/shared';
import { Button, ChannelIcon, Field, Input, Sheet, cn, useToast, Check, Loader, Lock, ShieldCheck, Smartphone } from '@lite/ui';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { invalidate } from '@/lib/query';

/**
 * start 를 주면 api.connect 대신 그걸 부른다 (처음 연결: 매장 없이 네이버 계정으로 매장 만들기).
 * onConnected: 연결되면 한 번 (처음 연결 화면이 홈으로 넘어갈 때)
 */
export function ConnectSheet({
  storeId,
  channel,
  existing,
  open,
  onClose,
  start: startOverride,
  onConnected,
}: {
  storeId: string;
  channel: ChannelKey;
  existing?: Connection;
  open: boolean;
  onClose: () => void;
  start?: (v: { username: string; password: string }) => Promise<Connection>;
  onConnected?: (c: Connection) => void;
}) {
  const toast = useToast();
  const meta = CHANNELS[channel];
  const [step, setStep] = useState<'form' | 'wait'>('form');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [conn, setConn] = useState<Connection | null>(null);
  const [answer, setAnswer] = useState('');
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    if (!open) return;
    const resume = existing && (existing.status === 'connecting' || existing.status === 'challenge');
    setStep(resume ? 'wait' : 'form');
    setConn(resume ? existing : null);
    setUsername('');
    setPassword('');
    setAnswer('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // 맥미니 진행 상황을 2초마다
  useEffect(() => {
    if (step !== 'wait' || !conn || conn.status === 'connected') return;
    const t = setInterval(async () => {
      const c = await api.connection(conn.id);
      setConn(c);
      if (c.status === 'connected') {
        invalidate(`conns:${c.storeId}`);
        invalidate(`home:${c.storeId}`);
        invalidate('stores');
        onConnected?.(c);
      }
    }, 2000);
    return () => clearInterval(t);
  }, [step, conn, onConnected]);

  async function start() {
    setBusy(true);
    try {
      const c = startOverride ? await startOverride({ username, password }) : await api.connect(storeId, channel, { username, password });
      setConn(c);
      setStep('wait');
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setBusy(false);
    }
  }

  async function sendAnswer() {
    if (!conn) return;
    setBusy(true);
    try {
      setConn(await api.answerChallenge(conn.id, answer));
      setAnswer('');
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setBusy(false);
    }
  }

  /** 재인증 요청: 저장된 아이디 · 비번으로 로그인을 처음부터 (새 보안 확인 문제를 받는다) */
  async function relogin() {
    if (!conn) return;
    setBusy(true);
    try {
      setConn(await api.relogin(conn.id));
      setAnswer('');
      setZoom(false);
      toast('처음부터 다시 로그인할게요. 새 확인이 오면 여기에 보여 드려요');
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setBusy(false);
    }
  }

  const done = conn?.status === 'connected';
  const failed = conn?.status === 'error' || conn?.status === 'needs_login';

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-3">
          <ChannelIcon channel={channel} size={28} />
          {meta.label} 연결
        </span>
      }
    >
      {step === 'form' && (
        <div className="flex flex-col gap-5 pt-1">
          <p className="text-base text-ink-2">
            {channel === 'naver' ? '스마트플레이스에 쓰는 네이버 아이디로 로그인해 주세요.' : channel === 'pos' ? '포스 관리자 사이트 아이디로 로그인해 주세요. 홀 주문과 매출을 가져와요.' : `${meta.label} 사장님 사이트 아이디로 로그인해 주세요.`} {channel === 'pos' ? '' : hasDeliverySales(channel) ? '리뷰와 지난 3년치 주문 · 매출을 가져오고, 사장님이 누른 답글만 대신 올려요.' : '리뷰를 가져오고, 사장님이 누른 답글만 대신 올려요.'}
          </p>
          <Field label="아이디">
            <Input autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="아이디" autoCapitalize="none" />
          </Field>
          <Field label="비밀번호">
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="비밀번호" onKeyDown={(e) => e.key === 'Enter' && username && password && start()} />
          </Field>
          <p className="flex gap-2 text-label text-ink-2">
            <Lock className="size-5 shrink-0" />
            비밀번호는 암호화해서 보관하고, 로그인할 때만 써요. 연결을 끊으면 바로 지워요.
          </p>
          <Button size="lg" block onClick={start} loading={busy} disabled={!username || !password}>
            연결하기
          </Button>
        </div>
      )}

      {step === 'wait' && conn && (
        <div className="flex flex-col items-center pt-2 pb-2 text-center">
          {done ? (
            <>
              <div className="flex size-12 animate-pop-in items-center justify-center rounded-full bg-ok-soft text-ok">
                <Check className="size-5" />
              </div>
              <p className="mt-4 text-xl font-semibold">연결됐어요!</p>
              <p className="mt-1 text-sm text-ink-2">
                {channel === 'naver' ? '이 계정의 매장을 불러오고 리뷰를 가져오는 중이에요. 몇 분 뒤 리뷰함에서 확인하세요.' : channel === 'pos' ? '홀 매출을 최근 것부터 가져오고 있어요. 매출 화면에서 확인하세요.' : hasDeliverySales(channel) ? '리뷰와 지난 매출을 최근 것부터 가져오고 있어요. 새 주문은 10분마다 들어와요.' : '리뷰를 가져오는 중이에요. 몇 분 뒤 리뷰함에서 확인하세요.'}
              </p>
              <Button size="lg" block className="mt-6" onClick={onClose}>
                확인
              </Button>
            </>
          ) : conn.status === 'challenge' && conn.challenge ? (
            <>
              <div className="flex size-12 items-center justify-center rounded-full bg-warn-soft text-warn">
                {conn.challenge.type === 'approve' ? <Smartphone className="size-5" /> : <ShieldCheck className="size-5" />}
              </div>
              <p className="mt-4 text-xl font-semibold">{conn.challenge.type === 'approve' ? '휴대폰에서 승인해 주세요' : conn.challenge.type === 'code' ? '인증번호를 넣어 주세요' : '네이버 보안 확인이에요'}</p>
              {/* 네이버 문제(예: 영수증에서 가장 싼 물건은?)는 질문을 크게 보여 준다 */}
              <p className={cn('mt-2', conn.challenge.type === 'captcha' ? 'text-base font-semibold text-ink' : 'max-w-xs text-sm text-ink-2')}>{conn.challenge.message}</p>
              {conn.challenge.image && (
                <button type="button" onClick={() => setZoom(true)} className="mt-4 block w-full overflow-hidden rounded-xl bg-white ring-1 ring-line" aria-label="그림 크게 보기">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={conn.challenge.image} alt="네이버 보안 확인 그림" className="mx-auto max-h-[46vh] w-full object-contain" />
                  <span className="block border-t border-line py-2 text-xs text-ink-2">눌러서 크게 보기</span>
                </button>
              )}
              {zoom && conn.challenge.image && (
                <div role="dialog" aria-label="그림 크게 보기" onClick={() => setZoom(false)} className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/90 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={conn.challenge.image} alt="네이버 보안 확인 그림 (크게)" className="max-h-[85vh] w-full object-contain" />
                  <p className="mt-3 text-sm text-white/80">아무 곳이나 누르면 닫혀요</p>
                </div>
              )}
              {conn.challenge.type !== 'approve' ? (
                <div className="mt-5 flex w-full gap-2">
                  <Input
                    inputMode={conn.challenge.type === 'code' ? 'numeric' : 'text'}
                    autoComplete="one-time-code"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder={conn.challenge.type === 'code' ? '6자리' : '답'}
                    className={cn('text-center font-semibold', conn.challenge.type === 'code' && 'tracking-[0.3em]')}
                  />
                  <Button size="lg" onClick={sendAnswer} loading={busy} disabled={!answer}>
                    확인
                  </Button>
                </div>
              ) : (
                <p className="mt-5 flex items-center gap-2 text-label text-ink-2">
                  <span className="size-2 animate-pulse rounded-full bg-warn" /> 승인을 기다리고 있어요
                </p>
              )}
              <Countdown until={conn.challenge.expiresAt} />
              <button type="button" onClick={relogin} disabled={busy} className="mt-2 min-h-11 text-label font-medium text-ink-2 underline underline-offset-4 disabled:opacity-50">
                {conn.challenge.type === 'approve' ? '승인 알림이 안 와요 · 재인증 요청하기' : '문제가 안 보이거나 모르겠어요 · 재인증 요청하기'}
              </button>
            </>
          ) : failed ? (
            <>
              <p className="text-xl font-semibold">연결하지 못했어요</p>
              <p className="mt-2 text-sm text-ink-2">{conn.error ?? '아이디 · 비밀번호를 확인해 주세요.'}</p>
              <Button size="lg" block className="mt-6" loading={busy} onClick={relogin}>
                재인증 요청하기
              </Button>
              <Button size="lg" variant="secondary" block className="mt-2" onClick={() => setStep('form')}>
                아이디 · 비밀번호 다시 입력
              </Button>
            </>
          ) : (
            <>
              <div className="flex size-12 items-center justify-center rounded-full bg-muted text-ink-2">
                <Loader className="size-5 animate-spin" />
              </div>
              <p className="mt-4 text-xl font-semibold">로그인하고 있어요</p>
              <p className="mt-2 max-w-xs text-sm text-ink-2">
                더비서 서버가 {meta.label}에 로그인하는 중이에요. 휴대폰 인증이 필요하면 바로 여기에 알려 드릴게요.
              </p>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}

function Countdown({ until }: { until: string }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.round((+new Date(until) - Date.now()) / 1000));
  return (
    <p className="mt-4 text-xs text-ink-2 tabular">
      남은 시간 {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
    </p>
  );
}
