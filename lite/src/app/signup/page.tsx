'use client';

/**
 * 가입 정보: 이름 · 성별 · 연령대 · 연락처 (모두 필수).
 * 카카오 · 네이버에서 받은 값은 미리 채워 두고, 빠진 것만 사장님이 채운다. 다 채우면 네이버 연결(매장)로.
 */
import { AGE_LABEL, AGE_RANGES, GENDER_LABEL, type AgeRange, type Gender } from '@lite/shared';
import { Button, Field, Input, Segmented, Spinner, useToast } from '@lite/ui';
import { ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Logo } from '@/components/logo';
import { api } from '@/lib/api';
import { invalidate, useQuery } from '@/lib/query';

/** 010-1234-5678 모양으로 (입력하면서) */
function formatPhone(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
}

export default function SignupPage() {
  const me = useQuery('me', () => api.me());
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender | ''>('');
  const [age, setAge] = useState<AgeRange | ''>('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const m = me.data;
    if (!m) return;
    setName(m.name === '사장님' ? '' : m.name);
    setGender(m.gender ?? '');
    setAge(m.ageRange ?? '');
    setPhone(m.phone ? formatPhone(m.phone) : '');
  }, [me.data]);

  const phoneOk = /^01\d-\d{3,4}-\d{4}$/.test(phone);
  const ok = name.trim() && gender && age && phoneOk;

  async function save() {
    if (!ok) return;
    setBusy(true);
    try {
      await api.saveProfile({ name: name.trim(), gender: gender as Gender, ageRange: age as AgeRange, phone });
      invalidate('me');
      const stores = await api.stores();
      router.replace(stores.length ? '/' : '/onboarding');
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setBusy(false);
    }
  }

  if (me.loading && !me.data)
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner />
      </div>
    );

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-lg flex-col px-5">
      <div className="flex h-14 items-center">
        <Logo size={24} />
      </div>
      <div className="flex flex-1 flex-col pt-6">
        <h1 className="text-[26px] leading-tight font-extrabold tracking-tight">사장님 정보를 확인해 주세요</h1>
        <p className="mt-2 text-[15px] text-ink-3">로그인한 계정에서 받은 정보예요. 빠진 것만 채워 주세요.</p>

        <div className="mt-8 flex flex-col gap-5">
          <Field label="이름">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="홍길동" autoComplete="name" maxLength={40} />
          </Field>
          <Field label="성별">
            <Segmented className="flex w-full [&>button]:flex-1" value={gender as Gender} onChange={(v) => setGender(v)} options={(['M', 'F'] as Gender[]).map((g) => ({ value: g, label: GENDER_LABEL[g] }))} />
          </Field>
          <Field label="연령대">
            <div className="grid grid-cols-4 gap-2">
              {AGE_RANGES.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAge(a)}
                  className={
                    age === a
                      ? 'h-11 rounded-xl border-2 border-brand bg-brand-soft text-[14px] font-bold text-brand-ink'
                      : 'h-11 rounded-xl border border-line bg-card text-[14px] font-medium text-ink-2'
                  }
                >
                  {AGE_LABEL[a]}
                </button>
              ))}
            </div>
          </Field>
          <Field label="휴대폰 번호" error={phone && !phoneOk ? '010-1234-5678 모양으로 적어 주세요' : undefined}>
            <Input inputMode="tel" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="010-1234-5678" autoComplete="tel" />
          </Field>
        </div>

        <div className="mt-6 flex gap-3 rounded-xl bg-muted p-3.5 text-[13px] leading-relaxed text-ink-2">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-ink-3" />
          <span>서비스 안내 · 본인 확인에만 쓰고, 다른 곳에 주지 않아요.</span>
        </div>

        <div className="mt-auto pt-8 pb-4">
          <Button size="lg" block onClick={save} loading={busy} disabled={!ok}>
            다음
          </Button>
        </div>
      </div>
    </div>
  );
}
