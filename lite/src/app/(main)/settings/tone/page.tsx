'use client';

import { planOf, type ToneSettings } from '@lite/shared';
import { ChevronRight, Pick, Select, Badge, Button, Card, Chip, Field, Input, Switch, Textarea, useToast, Plus, X } from '@lite/ui';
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
  const canAuto = planOf(me?.subscription?.plan).autoReply;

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
    <div className="max-w-2xl lg:mx-auto">
      <PageHeader title="답글 말투" sub="AI 가 사장님처럼 쓰도록 알려 주세요" back="/settings" />
      <div className="flex flex-col lg:gap-5">
        <Card first>
          <h2 className="text-lg font-semibold">말투 고르기</h2>
          <p className="mt-1 text-label text-ink-2">고른 말투로 리뷰 · 댓글 답글을 써요.</p>
          {tpls.data?.length ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {tpls.data.map((tp) => {
                const on = t.templateId === tp.id;
                return (
                  <Pick key={tp.id} on={on} onClick={() => set({ templateId: tp.id })} className="p-4">
                    <span className="flex items-center gap-2 pr-6 text-base font-medium">
                      {tp.name}
                      {tp.emoji && <span className="text-xs font-normal text-ink-2">이모지 씀</span>}
                    </span>
                    <span className="mt-0.5 block text-label text-ink-2">{tp.description}</span>
                    {tp.samples[0] && <span className="mt-3 line-clamp-2 block text-sm">“{tp.samples[0]}”</span>}
                  </Pick>
                );
              })}
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {STYLES.map((s) => (
                  <Pick key={s.value} on={t.style === s.value} onClick={() => set({ style: s.value, templateId: null })} className="p-4">
                    <span className="block pr-6 text-base font-medium">{s.label}</span>
                    <span className="mt-1 line-clamp-2 block text-label text-ink-2">{s.sample}</span>
                  </Pick>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-base font-medium">이모지 쓰기</span>
                <Switch checked={t.emoji} onChange={(v) => set({ emoji: v })} label="이모지" />
              </div>
            </>
          )}
        </Card>

        <Card>
          <h2 className="text-lg font-semibold">내가 쓴 답글 예시</h2>
          <p className="mt-1 text-label text-ink-2">직접 단 답글을 2~3개 넣으면 가장 비슷하게 써요.</p>
          <div className="mt-4 flex flex-col gap-2">
            {t.samples.map((s, i) => (
              <div key={i} className="flex items-start gap-2 rounded-xl bg-block-hi p-4 text-sm lg:bg-card">
                <span className="min-w-0 flex-1">{s}</span>
                <button onClick={() => set({ samples: t.samples.filter((_, k) => k !== i) })} className="relative shrink-0 text-ink-2 after:absolute after:-inset-3 hover:text-ink" aria-label="빼기">
                  <X className="size-5" />
                </button>
              </div>
            ))}
            <Textarea aria-label="새 답글 예시" rows={3} value={newSample} onChange={(e) => setNewSample(e.target.value)} placeholder="예: 늘 찾아주셔서 감사합니다! 다음엔 계란말이 서비스 드릴게요 ㅎㅎ" />
            <Button variant="secondary" disabled={!newSample.trim()} onClick={() => (set({ samples: [...t.samples, newSample.trim()] }), setNewSample(''))}>
              <Plus className="size-5" /> 예시 추가
            </Button>
          </div>
        </Card>

        <Card>
          <Field label="맺음말" hint="답글 끝에 붙여요. 비우면 붙이지 않아요.">
            <Input value={t.signature} onChange={(e) => set({ signature: e.target.value })} placeholder="- 온기식당 사장 드림" />
          </Field>
          <div className="mt-6">
            <span className="mb-2 block text-label font-medium text-ink-2">쓰지 말 말</span>
            <div className="flex flex-wrap gap-2 [&>input]:max-w-48">
              {t.bannedWords.map((w) => (
                <Chip key={w} onClick={() => set({ bannedWords: t.bannedWords.filter((x) => x !== w) })}>
                  {w} <X className="size-4 text-ink-2" />
                </Chip>
              ))}
              <Input
                inputSize="md" aria-label="쓰지 말 말 추가"
                value={newBan}
                onChange={(e) => setNewBan(e.target.value)}
                placeholder="단어를 적고 엔터"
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

        <Card>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                네이버 리뷰 자동 답글 {!canAuto && <Badge>결제 후</Badge>}
              </h2>
              <p className="mt-1 text-label text-ink-2">AI 가 좋은 리뷰로 본 것에 고른 말투로 답글을 바로 달아요. 불만 · 아쉬운 리뷰는 리뷰함에 남겨 두고 사장님이 확인한 뒤 등록해요.</p>
            </div>
            <Switch checked={t.autoReply.enabled} disabled={!canAuto} onChange={(v) => set({ autoReply: { ...t.autoReply, enabled: v } })} label="자동 답글" />
          </div>
          {!canAuto && (
            <Link href="/settings/plan" className="mt-2 -mb-2 inline-flex h-11 items-center gap-1 text-sm font-medium lg:h-8">
              요금제 보기 <ChevronRight className="size-4" />
            </Link>
          )}
          {t.autoReply.enabled && (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="언제 달까요">
                <Select
                  value={t.autoReply.at === 'now' ? 'now' : 'time'}
                  onChange={(e) => set({ autoReply: { ...t.autoReply, at: e.target.value === 'now' ? 'now' : '21:00' } })}
                >
                  <option value="now">리뷰가 오면 바로</option>
                  <option value="time">하루 한 번 정한 시각에</option>
                </Select>
              </Field>
              {t.autoReply.at === 'now' ? (
                <Field label="별점이 있는 리뷰는">
                  <Select value={t.autoReply.minRating} onChange={(e) => set({ autoReply: { ...t.autoReply, minRating: Number(e.target.value) } })}>
                    <option value={5}>5점만</option>
                    <option value={4}>4점 이상</option>
                  </Select>
                </Field>
              ) : (
                <Field label="등록 시각">
                  <Input type="time" value={t.autoReply.at} onChange={(e) => set({ autoReply: { ...t.autoReply, at: e.target.value } })} />
                </Field>
              )}
            </div>
          )}
        </Card>

        <div className="sticky bottom-[calc(76px+var(--lite-safe-bottom,env(safe-area-inset-bottom,0px)))] z-20 -mx-4 bg-canvas px-4 py-3 lg:static lg:m-0 lg:p-0">
          <Button block size="lg" onClick={save} loading={saving}>
            저장
          </Button>
        </div>
      </div>
    </div>
  );
}
