'use client';

import { Button, Card, Switch, useToast } from '@lite/ui';
import { BellRing } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SettingsGroup, SettingsRow } from '@/components/settings-ui';
import { PageHeader } from '@/components/shell';
import { useBridge } from '@/lib/bridge';

type Prefs = { badReview: boolean; newReview: boolean; dailyDigest: boolean; weeklyReport: boolean; challenge: boolean };
const DEFAULT: Prefs = { badReview: true, newReview: false, dailyDigest: true, weeklyReport: true, challenge: true };

const ROWS: { key: keyof Prefs; title: string; detail: string }[] = [
  { key: 'badReview', title: '불만 리뷰', detail: '별점 3점 이하 · 부정 리뷰가 오면 바로' },
  { key: 'newReview', title: '모든 새 리뷰 · 댓글', detail: '리뷰가 많으면 알림이 잦을 수 있어요' },
  { key: 'dailyDigest', title: '저녁 요약', detail: '매일 저녁 8시, 답 안 한 리뷰 개수' },
  { key: 'weeklyReport', title: '주간 리포트', detail: '월요일 아침 9시' },
  { key: 'challenge', title: '로그인 인증 요청', detail: '휴대폰 승인 · 인증번호가 필요할 때 (끌 수 없어요)' },
];

export default function NotificationsPage() {
  const toast = useToast();
  const bridge = useBridge();
  const [p, setP] = useState<Prefs>(DEFAULT);
  const [pushOk, setPushOk] = useState<boolean | null>(null);

  useEffect(() => {
    fetch('/api/notifications/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((v: Prefs | null) => v && setP({ ...DEFAULT, ...v }))
      .catch(() => {});
  }, []);

  async function update(k: keyof Prefs, v: boolean) {
    const next = { ...p, [k]: v };
    setP(next);
    await fetch('/api/notifications/settings', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(next) }).catch(() => toast('저장하지 못했어요', { tone: 'bad' }));
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="알림" back="/settings" />
      <div className="flex flex-col gap-6">
        {bridge && pushOk !== true && (
          <Card className="flex items-center gap-4 p-5">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <BellRing className="size-5" />
            </span>
            <div className="flex-1">
              <p className="text-[15px] font-bold">휴대폰 알림을 켜 주세요</p>
              <p className="text-[13px] text-ink-3">불만 리뷰와 로그인 인증을 바로 알려 드려요</p>
            </div>
            <Button
              size="sm"
              onClick={async () => {
                const r = await bridge.requestPush();
                setPushOk(!!r);
                if (!r) bridge.openSettings();
              }}
            >
              켜기
            </Button>
          </Card>
        )}
        <SettingsGroup title="알림 받을 것">
          {ROWS.map((r) => (
            <SettingsRow key={r.key} title={r.title} detail={r.detail} right={<Switch checked={p[r.key]} disabled={r.key === 'challenge'} onChange={(v) => update(r.key, v)} label={r.title} />} />
          ))}
        </SettingsGroup>
      </div>
    </div>
  );
}
