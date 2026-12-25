'use client';

import { CHANNELS, planOf } from '@lite/shared';
import { Avatar, Card, CardHeader, Bell, CreditCard, Wallet, FileText, Headphones, LinkIcon, LogOut, Quote, Receipt, Shield, StoreIcon, UserX } from '@lite/ui';
import { ConsentRows } from '@/components/consent-rows';
import { SettingsGroup, SettingsRow } from '@/components/settings-ui';
import { PageHeader } from '@/components/shell';
import { ThemeRow } from '@/components/theme-row';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useQuery } from '@/lib/query';

export default function SettingsPage() {
  const { me, store, storeId } = useApp();
  const conns = useQuery(storeId ? `conns:${storeId}` : null, () => api.connections(storeId!));
  const linked = conns.data?.filter((c) => c.status === 'connected').map((c) => CHANNELS[c.channel].short) ?? [];
  const sub = me?.subscription;

  return (
    <div className="max-w-2xl lg:mx-auto">
      <PageHeader title="설정" />
      <div className="flex flex-col lg:gap-5">
        <Card first>
          <div className="flex items-center gap-3">
            <Avatar name={me?.name ?? null} size={48} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-semibold">{me?.name}</p>
              <p className="truncate text-label text-ink-2">{me?.email}</p>
            </div>
          </div>
        </Card>

        <SettingsGroup title={store?.name}>
          <SettingsRow href="/settings/connections" icon={<LinkIcon className="size-5" />} title="채널 연결" detail={linked.length ? `${linked.join(' · ')} 연결됨` : '네이버 · 인스타 · 스레드'} />
          <SettingsRow href="/settings/tone" icon={<Quote className="size-5" />} title="답글 말투 · 자동 답글" detail="더비서가 사장님처럼 쓰게" />
          <SettingsRow href="/settings/store" icon={<StoreIcon className="size-5" />} title="매장 정보" detail={store?.address} />
        </SettingsGroup>

        <SettingsGroup title="계정">
          <SettingsRow href="/settings/plan" icon={<CreditCard className="size-5" />} title="요금제" detail={sub ? planOf(sub.plan).name : ''} />
          <SettingsRow href="/settings/billing" icon={<Wallet className="size-5" />} title="결제수단 · 결제 내역" detail={sub?.card ? `${sub.card.brand} •••• ${sub.card.last4}` : '토스페이먼츠 브랜드페이'} />
          <SettingsRow href="/settings/notifications" icon={<Bell className="size-5" />} title="알림" detail="불만 리뷰 · 주간 리포트" />
        </SettingsGroup>

        <Card>
          <CardHeader title="화면 모드" sub="이 기기에만 적용돼요" />
          <ThemeRow />
        </Card>

        <SettingsGroup title="도움">
          <SettingsRow href="mailto:thebesir.info@gmail.com" icon={<Headphones className="size-5" />} title="고객센터" detail="평일 10시 ~ 18시" />
        </SettingsGroup>

        <SettingsGroup title="약관 및 정책">
          <SettingsRow href="/terms" icon={<FileText className="size-5" />} title="이용약관" />
          <SettingsRow href="/privacy" icon={<Shield className="size-5" />} title="개인정보 처리방침" />
          <SettingsRow href="/refund" icon={<Receipt className="size-5" />} title="환불 정책" />
          <ConsentRows />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow
            danger
            icon={<LogOut className="size-5" />}
            title="로그아웃"
            onClick={async () => {
              await api.logout();
              location.href = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/login`;
            }}
          />
          <SettingsRow
            danger
            icon={<UserX className="size-5" />}
            title="탈퇴"
            onClick={async () => {
              if (!confirm('탈퇴할까요? 연결한 계정 · 매장 · 게시물 정보가 지워지고 구독도 해지돼요. 되돌릴 수 없어요.')) return;
              try {
                await api.deleteAccount();
                location.href = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/login`;
              } catch (e) {
                alert(e instanceof Error ? e.message : '탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요.');
              }
            }}
          />
        </SettingsGroup>
        <p className="pt-2 pb-4 text-center text-xs text-ink-2">더비서 라이트 · v0.1.0</p>
      </div>
    </div>
  );
}
