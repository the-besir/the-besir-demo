'use client';

import { INDUSTRY_LABEL, type Industry } from '@lite/shared';
import { Button, Card, Field, Input, useToast } from '@lite/ui';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { invalidate } from '@/lib/query';

export default function StoreInfoPage() {
  const { store } = useApp();
  const toast = useToast();
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState<Industry>('korean');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!store) return;
    setName(store.name);
    setIndustry(store.industry);
    setAddress(store.address);
  }, [store]);

  if (!store) return null;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="매장 정보" back="/settings" />
      <Card className="flex flex-col gap-4 p-5">
        <Field label="매장 이름">
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="업종" hint="AI 가 리뷰 주제를 나눌 때 써요">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(INDUSTRY_LABEL) as Industry[]).map((k) => (
              <button key={k} onClick={() => setIndustry(k)} className={`h-9 rounded-full border px-3.5 text-[13px] font-semibold transition ${industry === k ? 'border-ink bg-ink text-card' : 'border-line text-ink-2'}`}>
                {INDUSTRY_LABEL[k]}
              </button>
            ))}
          </div>
        </Field>
        <Field label="주소">
          <Input value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>
        <Field label="네이버 플레이스 ID" hint="매장 등록할 때 검색으로 정해져요">
          <Input value={store.placeId ?? ''} disabled />
        </Field>
        <Button
          size="lg"
          loading={saving}
          onClick={async () => {
            setSaving(true);
            await api.updateStore(store.id, { name, industry, address });
            invalidate('stores');
            setSaving(false);
            toast('저장했어요', { tone: 'ok' });
          }}
        >
          저장
        </Button>
      </Card>
    </div>
  );
}
