'use client';

import type { ToneSettings } from '@lite/shared';
import { Badge, Button, Card, Chip, Field, Input, Switch, Textarea, cn, useToast } from '@lite/ui';
import { Plus, Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { invalidate, useQuery } from '@/lib/query';

const STYLES: { value: ToneSettings['style']; label: string; sample: string }[] = [
  { value: 'friendly', label: '다정하게', sample: '찾아주셔서 감사해요! 다음에 오시면 더 맛있게 준비해 둘게요 😊' },
  { value: 'polite', label: '정중하게', sample: '소중한 후기 남겨 주셔서 진심으로 감사드립니다. 더 좋은 맛으로 보답하겠습니다.' },
  { value: 'cheerful', label: '발랄하게', sample: '와 감사합니다!! 🙌 또 놀러 오세요~ 기다릴게요!' },
  { value: 'calm', label: '담백하게', sample: '감사합니다. 늘 같은 맛으로 기다리겠습니다.' },
];

export default function TonePage() {
  const { store, me } = useApp();
  const toast = useToast();
  const [t, setT] = useState<ToneSettings | null>(null);
  const [newSample, setNewSample] = useState('');
  const [newBan, setNewBan] = useState('');
  const [saving, setSaving] = useState(false);
  const tpls = useQuery('tone-templates', () => api.toneTemplates());
  const canAuto = me?.subscription.plan === 'pro' || me?.subscription.plan === 'plus' || me?.subscription.status === 'trialing';

  useEffect(() => {
    if (store) setT(structuredClone(store.tone));
  }, [store]);

  if (!t || !store) return null;
  const set = (p: Partial<ToneSettings>) => setT({ ...t, ...p });

  async function save() {
    setSaving(true);
    try {
      await api.updateStore(store!.id, { tone: t! });
      invalidate('stores');
      toast('저장했어요. 다음 초안부터 반영돼요', { tone: 'ok' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="답글 말투" sub="AI 가 사장님처럼 쓰도록 알려 주세요" back="/settings" />
      <div className="flex flex-col gap-4">
        <Card className="p-5">
          <h3 className="text-[15px] font-bold">말투 템플릿</h3>
          <p className="mt-1 text-[13px] text-ink-3">고른 말투로 리뷰 · 댓글 답글을 써요.</p>
          {tpls.data?.length ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {tpls.data.map((tp) => {
                const on = t.templateId === tp.id;
                return (
                  <button
                    key={tp.id}
                    onClick={() => set({ templateId: tp.id })}
                    className={cn('rounded-xl border p-3 text-left transition', on ? 'border-brand bg-brand-soft/60 ring-2 ring-brand/15' : 'border-line')}
                    aria-pressed={on}
                  >
                    <span className="flex items-center gap-1.5 text-[14px] font-bold">
                      {tp.name}
                      {tp.emoji && <span className="text-xs font-medium text-ink-3">이모지</span>}
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-3">{tp.description}</span>
                    {tp.samples[0] && <span className="mt-2 line-clamp-2 block rounded-lg bg-muted px-2.5 py-2 text-xs leading-relaxed text-ink-2">{tp.samples[0]}</span>}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {STYLES.map((s) => (
                  <button key={s.value} onClick={() => set({ style: s.value, templateId: null })} className={cn('rounded-xl border p-3 text-left transition', t.style === s.value ? 'border-brand bg-brand-soft/60 ring-2 ring-brand/15' : 'border-line')}>
                    <span className="text-[14px] font-bold">{s.label}</span>
                    <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-ink-3">{s.sample}</span>
                  </button>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-[14px] font-semibold">이모지 쓰기</span>
                <Switch checked={t.emoji} onChange={(v) => set({ emoji: v })} label="이모지" />
              </div>
            </>
          )}
        </Card>

        <Card className="p-5">
          <h3 className="flex items-center gap-2 text-[15px] font-bold">
            내가 쓴 답글 예시 <Badge tone="brand"><Sparkles className="size-3" /> 가장 효과 좋아요</Badge>
          </h3>
          <p className="mt-1 text-[13px] text-ink-3">평소에 직접 단 답글을 2~3개 넣으면 AI 가 그대로 따라 써요.</p>
          <div className="mt-3 flex flex-col gap-2">
            {t.samples.map((s, i) => (
              <div key={i} className="flex items-start gap-2 rounded-xl bg-muted p-3 text-[13px] leading-relaxed">
                <span className="flex-1">{s}</span>
                <button onClick={() => set({ samples: t.samples.filter((_, k) => k !== i) })} className="text-ink-3" aria-label="빼기">
                  <X className="size-4" />
                </button>
              </div>
            ))}
            <Textarea rows={3} value={newSample} onChange={(e) => setNewSample(e.target.value)} placeholder="예: 늘 찾아주셔서 감사합니다! 다음엔 계란말이 서비스 드릴게요 ㅎㅎ" />
            <Button variant="secondary" disabled={!newSample.trim()} onClick={() => (set({ samples: [...t.samples, newSample.trim()] }), setNewSample(''))}>
              <Plus className="size-4" /> 예시 추가
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <Field label="맺음말" hint="답글 끝에 붙여요. 비우면 붙이지 않아요.">
            <Input value={t.signature} onChange={(e) => set({ signature: e.target.value })} placeholder="- 온기식당 사장 드림" />
          </Field>
          <div className="mt-4">
            <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">쓰지 말 말</span>
            <div className="flex flex-wrap gap-1.5">
              {t.bannedWords.map((w) => (
                <Chip key={w} onClick={() => set({ bannedWords: t.bannedWords.filter((x) => x !== w) })}>
                  {w} <X className="size-3" />
                </Chip>
              ))}
              <Input
                className="h-8 w-36 rounded-full px-3 text-[13px]"
                value={newBan}
                onChange={(e) => setNewBan(e.target.value)}
                placeholder="+ 단어 추가"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newBan.trim()) {
                    set({ bannedWords: [...t.bannedWords, newBan.trim()] });
                    setNewBan('');
                  }
                }}
              />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="flex items-center gap-2 text-[15px] font-bold">
                네이버 리뷰 자동 답글 {!canAuto && <Badge tone="brand">프로</Badge>}
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-3">AI 가 좋은 리뷰로 본 것에 고른 말투로 답글을 바로 달아요. 불만 · 아쉬운 리뷰는 리뷰함에 남겨 두고 사장님이 확인한 뒤 등록해요.</p>
            </div>
            <Switch checked={t.autoReply.enabled} disabled={!canAuto} onChange={(v) => set({ autoReply: { ...t.autoReply, enabled: v } })} label="자동 답글" />
          </div>
          {!canAuto && (
            <Link href="/settings/plan" className="mt-3 inline-block text-[13px] font-semibold text-brand">
              요금제 보기 →
            </Link>
          )}
          {t.autoReply.enabled && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Field label="언제 달까요">
                <select
                  value={t.autoReply.at === 'now' ? 'now' : 'time'}
                  onChange={(e) => set({ autoReply: { ...t.autoReply, at: e.target.value === 'now' ? 'now' : '21:00' } })}
                  className="h-12 w-full rounded-xl border border-line bg-card px-3 text-[15px]"
                >
                  <option value="now">리뷰가 오면 바로</option>
                  <option value="time">하루 한 번 정한 시각에</option>
                </select>
              </Field>
              {t.autoReply.at === 'now' ? (
                <Field label="별점이 있는 리뷰는">
                  <select value={t.autoReply.minRating} onChange={(e) => set({ autoReply: { ...t.autoReply, minRating: Number(e.target.value) } })} className="h-12 w-full rounded-xl border border-line bg-card px-3 text-[15px]">
                    <option value={5}>5점만</option>
                    <option value={4}>4점 이상</option>
                  </select>
                </Field>
              ) : (
                <Field label="등록 시각">
                  <Input type="time" value={t.autoReply.at} onChange={(e) => set({ autoReply: { ...t.autoReply, at: e.target.value } })} />
                </Field>
              )}
            </div>
          )}
        </Card>

        <div className="pb-safe sticky bottom-[calc(62px+var(--lite-safe-bottom,env(safe-area-inset-bottom)))] -mx-4 bg-canvas/90 px-4 py-3 backdrop-blur-xl lg:static lg:mx-0 lg:bg-transparent lg:p-0">
          <Button block size="lg" onClick={save} loading={saving}>
            저장
          </Button>
        </div>
      </div>
    </div>
  );
}
