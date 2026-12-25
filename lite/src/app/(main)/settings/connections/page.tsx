'use client';

import { ago, CHANNELS, hasDeliverySales, type ChannelKey, type Connection } from '@lite/shared';
import { Badge, Button, ChannelIcon, Sheet, Skeleton, useToast, Lock } from '@lite/ui';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ConnectSheet } from '@/components/connect-sheet';
import { SettingsGroup } from '@/components/settings-ui';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { invalidate, useQuery } from '@/lib/query';

const DESC: Record<ChannelKey, string> = {
  naver: '방문자 리뷰 모으기 · 분석 · 답글 등록',
  ig: '댓글 답글 · 게시물 · 릴스 · 스토리 올리기',
  th: '답글 · 글 올리기',
  bm: '리뷰 답글 · 주문 · 매출 · 정산',
  cpe: '리뷰 답글 · 주문 · 매출 · 정산',
  ygy: '리뷰 답글 · 주문 · 매출',
  bdtg: '리뷰 답글 · 주문 · 매출',
  ddg: '리뷰 답글',
  pos: '홀 매출 · 메뉴별 판매',
};

function StatusBadge({ c }: { c: Connection }) {
  switch (c.status) {
    case 'connected':
      return <Badge tone="ok" dot>연결됨</Badge>;
    case 'connecting':
      return <Badge tone="info" dot>로그인 중</Badge>;
    case 'challenge':
      return <Badge tone="warn" dot>인증 필요</Badge>;
    case 'needs_login':
      return <Badge tone="bad" dot>다시 로그인</Badge>;
    case 'error':
      return <Badge tone="bad" dot>오류</Badge>;
    default:
      return null;
  }
}

export default function ConnectionsPage() {
  const { storeId, me } = useApp();
  const toast = useToast();
  const q = useQuery(storeId ? `conns:${storeId}` : null, () => api.connections(storeId!), { refreshMs: 5000 });
  const [sheet, setSheet] = useState<ChannelKey | null>(null);

  // 인스타 · 스레드 OAuth 에서 돌아옴: ?ok=ig 또는 ?error=...&ch=ig
  useEffect(() => {
    const sp = new URLSearchParams(location.search);
    const ok = sp.get('ok') as ChannelKey | null;
    const err = sp.get('error');
    const ch = (ok ?? sp.get('ch')) as ChannelKey | null;
    if (!ok && !err) return;
    const name = ch && CHANNELS[ch] ? CHANNELS[ch].label : '계정';
    if (ok) toast(`${name} 연결했어요`, { tone: 'ok' });
    // 서버가 알려 준 이유(토큰 교환 · 계정 찾기 실패 등)는 같이 보여 준다. 취소 · 만료처럼 뻔한 것은 빼고
    else if (err && !['denied', 'state', 'channel', 'access_denied'].includes(err))
      toast(`${name} 연결하지 못했어요: ${err}`, { tone: 'bad' });
    else toast(`${name} 연결하지 못했어요. 다시 시도해 주세요`, { tone: 'bad' });
    history.replaceState(null, '', location.pathname);
    invalidate('conns:');
  }, [toast]);
  const [off, setOff] = useState<Connection | null>(null);
  const [oauthBusy, setOauthBusy] = useState<ChannelKey | null>(null);
  const plan = me?.subscription.plan;

  async function oauth(ch: 'ig' | 'th') {
    setOauthBusy(ch);
    try {
      const r = await api.oauthStart(ch, storeId!);
      if (r.url) location.href = r.url;
      else {
        invalidate(`conns:${storeId}`);
        toast(`${CHANNELS[ch].label}를 연결했어요`, { tone: 'ok' });
      }
    } finally {
      setOauthBusy(null);
    }
  }

  const groups: { title: string; keys: ChannelKey[]; soon?: string }[] = [
    { title: '리뷰 · SNS', keys: ['naver', 'ig', 'th'] },
    { title: '배달앱', keys: ['bm', 'cpe', 'ygy', 'bdtg', 'ddg'] },
    { title: '포스(POS)', keys: ['pos'], soon: '곧 열려요' },
  ];

  return (
    <div className="max-w-2xl lg:mx-auto">
      <PageHeader title="채널 연결" sub="연결한 채널의 리뷰 · 댓글 · 매출이 한곳에 모여요" back="/settings" />
      <div className="flex flex-col lg:gap-5">
        {groups.map((g, gi) => (
          <SettingsGroup
            key={g.title}
            first={gi === 0}
            title={
              <span className="flex items-center gap-2">
                {g.title} {g.soon && <Badge>{g.soon}</Badge>}
              </span>
            }
          >
              {!q.data
                ? g.keys.map((k) => <Skeleton key={k} className="my-3 h-12" />)
                : g.keys.map((k) => {
                    const c = q.data!.find((x) => x.channel === k)!;
                    const meta = CHANNELS[k];
                    const locked = !!g.soon;
                    return (
                      <div key={k} className="flex min-h-16 items-center gap-3 py-4">
                        <ChannelIcon channel={k} size={40} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-base font-medium">{meta.label}</span>
                            <StatusBadge c={c} />
                          </div>
                          <p className="mt-0.5 text-label text-ink-2">
                            {c.status === 'connected' ? `${c.account ?? ''} · ${ago(c.lastSyncAt)} 동기화` : c.status === 'needs_login' ? '비밀번호가 바뀌었거나 로그인이 풀렸어요' : DESC[k]}
                          </p>
                        </div>
                        {locked ? (
                          <Lock className="size-5 shrink-0 text-ink-3" aria-label="아직 못 써요" />
                        ) : c.status === 'connected' ? (
                          <Button variant="secondary" size="sm" onClick={() => setOff(c)}>
                            끊기
                          </Button>
                        ) : meta.auth === 'oauth' ? (
                          plan === 'free' ? (
                            <Link href="/settings/plan" className="shrink-0 text-label font-medium underline underline-offset-4">
                              결제 후 연결
                            </Link>
                          ) : (
                            <Button size="sm" variant="dark" loading={oauthBusy === k} onClick={() => oauth(k as 'ig' | 'th')}>
                              연결
                            </Button>
                          )
                        ) : (
                          <Button size="sm" variant={c.status === 'challenge' || c.status === 'needs_login' ? 'primary' : 'dark'} onClick={() => setSheet(k)}>
                            {c.status === 'challenge' ? '인증하기' : c.status === 'connecting' ? '보기' : c.status === 'needs_login' ? '다시 연결' : '연결'}
                          </Button>
                        )}
                      </div>
                    );
                  })}
          </SettingsGroup>
        ))}
        <p className="pt-5 text-label text-ink-2 lg:px-7 lg:pt-0">
          인스타그램은 프로페셔널(비즈니스 · 크리에이터) 계정만 연결할 수 있어요. 개인 계정이면 인스타 앱 › 설정 › 계정 유형에서 바꿔 주세요.
        </p>
      </div>

      {sheet && storeId && <ConnectSheet open={!!sheet} onClose={() => setSheet(null)} storeId={storeId} channel={sheet} existing={q.data?.find((c) => c.channel === sheet)} />}

      <Sheet
        open={!!off}
        onClose={() => setOff(null)}
        size="sm"
        title={off ? `${CHANNELS[off.channel].label} 연결을 끊을까요?` : ''}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" size="lg" onClick={() => setOff(null)}>
              취소
            </Button>
            <Button
              variant="danger"
              size="lg"
              block
              onClick={async () => {
                await api.disconnect(off!.id);
                invalidate(`conns:${storeId}`);
                setOff(null);
                toast('연결을 끊었어요');
              }}
            >
              끊기
            </Button>
          </div>
        }
      >
        <p className="text-base text-ink-2">저장된 로그인 정보를 바로 지우고, 새 {off && hasDeliverySales(off.channel) ? '리뷰와 매출을' : '리뷰를'} 더 가져오지 않아요. 이미 가져온 것은 남아 있어요.</p>
      </Sheet>
    </div>
  );
}
