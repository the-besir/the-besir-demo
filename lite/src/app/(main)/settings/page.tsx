'use client';

import { CHANNELS, planOf, PLANS } from '@lite/shared';
import { Avatar, Badge, Card } from '@lite/ui';
import { Bell, CreditCard, Wallet, FileText, Headphones, Link2, LogOut, MessageSquareQuote, ReceiptText, Shield, Store, UserX } from 'lucide-react';
import Link from 'next/link';
import { ConsentRows } from '@/components/consent-rows';
import { SettingsGroup, SettingsRow } from '@/components/settings-ui';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useQuery } from '@/lib/query';

export default function SettingsPage() {
  const { me, store, storeId } = useApp();
  const conns = useQuery(storeId ? `conns:${storeId}` : null, () => api.connections(storeId!));
  const linked = conns.data?.filter((c) => c.status === 'connected').map((c) => CHANNELS[c.channel].short) ?? [];
  const sub = me?.subscription;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="설정" />
      <div className="flex flex-col gap-6">
        <Card className="flex items-center gap-4 p-5">
          <Avatar name={me?.name ?? null} size={52} />
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-bold">{me?.name}</p>
            <p className="truncate text-[13px] text-ink-3">{me?.email}</p>
          </div>
          {sub && (
            <Link href="/settings/plan">
              <Badge tone="brand">{planOf(sub.plan).name} · 요금제 보기</Badge>
            </Link>
          )}
        </Card>

        <SettingsGroup title={store?.name}>
          <SettingsRow href="/settings/connections" icon={<Link2 className="size-[18px]" />} title="채널 연결" detail={linked.length ? `${linked.join(' · ')} 연결됨` : '네이버 · 인스타 · 스레드'} />
          <SettingsRow href="/settings/tone" icon={<MessageSquareQuote className="size-[18px]" />} title="답글 말투 · 자동 답글" detail="AI 가 사장님처럼 쓰게" />
          <SettingsRow href="/settings/store" icon={<Store className="size-[18px]" />} title="매장 정보" detail={store?.address} />
        </SettingsGroup>

        <SettingsGroup title="계정">
          <SettingsRow href="/settings/plan" icon={<CreditCard className="size-[18px]" />} title="요금제" detail={sub ? planOf(sub.plan).name : ''} />
          <SettingsRow href="/settings/billing" icon={<Wallet className="size-[18px]" />} title="결제수단 · 결제 내역" detail={sub?.card ? `${sub.card.brand} •••• ${sub.card.last4}` : '토스페이먼츠 브랜드페이'} />
          <SettingsRow href="/settings/notifications" icon={<Bell className="size-[18px]" />} title="알림" detail="불만 리뷰 · 주간 리포트" />
        </SettingsGroup>

        <SettingsGroup title="도움">
          <SettingsRow href="mailto:thebesir.info@gmail.com" icon={<Headphones className="size-[18px]" />} title="고객센터" detail="평일 10시 ~ 18시" />
        </SettingsGroup>

        <SettingsGroup title="약관 및 정책">
          <SettingsRow href="/terms" icon={<FileText className="size-[18px]" />} title="이용약관" />
          <SettingsRow href="/privacy" icon={<Shield className="size-[18px]" />} title="개인정보 처리방침" />
          <SettingsRow href="/refund" icon={<ReceiptText className="size-[18px]" />} title="환불 정책" />
          <ConsentRows />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow
            danger
            icon={<LogOut className="size-[18px]" />}
            title="로그아웃"
            onClick={async () => {
              await api.logout();
              location.href = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/login`;
            }}
          />
          <SettingsRow
            danger
            icon={<UserX className="size-[18px]" />}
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
        <p className="pb-4 text-center text-xs text-ink-3">더비서 라이트 · v0.1.0</p>
      </div>
    </div>
  );
}
