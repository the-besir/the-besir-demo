'use client';

import { POST_CHANNEL_LABEL, type AiJobState, type CaptionDraft, type PostChannel, type PostMediaInput, type PostTemplate } from '@lite/shared';
import { Avatar, Button, Card, Chip, Input, Textarea, canvasBlob, cn, loadImage, renderTemplate, useToast } from '@lite/ui';
import { Ban, Bookmark, Check, Heart, ImagePlus, Loader2, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { PageHeader } from '@/components/shell';
import { TemplatePreview, type LocalMedia } from '@/components/template-preview';
import { api, waitJob } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { invalidate, useQuery } from '@/lib/query';

export default function NewPostPage() {
  return (
    <Suspense>
      <Composer />
    </Suspense>
  );
}

const IDEAS = ['오늘의 메뉴', '신메뉴 출시', '이번 주 이벤트', '영업시간 안내', '단골 감사 인사', '비 오는 날 추천'];
/** 어디에 올릴까요: 계정 */
const PLACES: { key: 'ig' | 'th'; label: string }[] = [
  { key: 'ig', label: '인스타그램' },
  { key: 'th', label: '스레드' },
];
/** 어떻게 올릴까요: 올리는 방식 (피드 · 릴스 · 스토리는 인스타, 스레드는 스레드) */
const CHANNELS: { key: PostChannel; needs: 'ig' | 'th'; hint: string }[] = [
  { key: 'ig', needs: 'ig', hint: '사진 · 4:5' },
  { key: 'reel', needs: 'ig', hint: '동영상' },
  { key: 'story', needs: 'ig', hint: '24시간' },
  { key: 'th', needs: 'th', hint: '글 + 사진' },
];
type IgKind = 'ig' | 'reel' | 'story';

function Step({ n, title, children, done }: { n: number; title: string; children: React.ReactNode; done?: boolean }) {
  return (
    <section className="rounded-2xl bg-card p-5 shadow-card">
      <h3 className="mb-3.5 flex items-center gap-2.5 text-[15px] font-bold">
        <span className={cn('flex size-6 items-center justify-center rounded-full text-xs font-bold', done ? 'bg-brand text-white' : 'bg-muted text-ink-2')}>{done ? <Check className="size-3.5" strokeWidth={3} /> : n}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

function Composer() {
  const { storeId, store } = useApp();
  const router = useRouter();
  const sp = useSearchParams();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [media, setMedia] = useState<LocalMedia[]>([]);
  const [tplId, setTplId] = useState<string | null>(null);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [stage, setStage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [memo, setMemo] = useState(sp.get('memo') ?? '');
  const [places, setPlaces] = useState<{ ig: boolean; th: boolean }>({ ig: true, th: false });
  const [igKinds, setIgKinds] = useState<IgKind[]>(['ig']);
  const [drafts, setDrafts] = useState<CaptionDraft[] | null>(null);
  const [writing, setWriting] = useState(false);
  const [pick, setPick] = useState(0);
  const [caption, setCaption] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [at, setAt] = useState(() => {
    const d = new Date(Date.now() + 86_400_000);
    d.setHours(11, 30, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [saving, setSaving] = useState(false);

  const conns = useQuery(storeId ? `conns:${storeId}` : null, () => api.connections(storeId!));
  const connected = (k: 'ig' | 'th') => conns.data?.find((c) => c.channel === k)?.status === 'connected';
  // 처음엔 연결된 계정(인스타그램 · 스레드)을 모두 골라 둔다. 사장님이 한 번 고치면 그대로
  const touchedChannels = useRef(false);
  useEffect(() => {
    if (touchedChannels.current || !conns.data) return;
    const on = (k: 'ig' | 'th') => conns.data!.some((c) => c.channel === k && c.status === 'connected');
    if (on('ig') || on('th')) setPlaces({ ig: on('ig'), th: on('th') });
  }, [conns.data]);
  /** 실제로 올릴 곳 = 고른 계정 × 고른 방식 (연결된 계정만) */
  const channels = useMemo<PostChannel[]>(
    () => [...(places.ig && connected('ig') ? igKinds : []), ...(places.th && connected('th') ? (['th'] as const) : [])],
    [places, igKinds, conns.data], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const togglePlace = (k: 'ig' | 'th') => {
    touchedChannels.current = true;
    setPlaces((p) => ({ ...p, [k]: !p[k] }));
    // 인스타를 다시 켰는데 방식이 하나도 없으면 피드
    if (k === 'ig' && !places.ig && !igKinds.length) setIgKinds(['ig']);
  };
  const tpls = useQuery('post-templates', () => api.postTemplates());
  const hasVideo = media.some((m) => m.kind === 'video');
  const hasImage = media.some((m) => m.kind === 'image');
  // 올린 사진 · 영상 종류를 모두 받는 템플릿만
  const usable = useMemo(
    () => (tpls.data ?? []).filter((t) => (!hasVideo || t.kinds.includes('video')) && (!hasImage || t.kinds.includes('image'))),
    [tpls.data, hasVideo, hasImage],
  );
  const tpl: PostTemplate | null = usable.find((t) => t.id === tplId) ?? null;
  useEffect(() => {
    if (tplId && tpls.data && !usable.some((t) => t.id === tplId)) setTplId(null);
  }, [usable, tplId, tpls.data]);
  // 기기 안 주소는 화면을 떠나면 놓는다
  const locals = useRef<string[]>([]);
  useEffect(() => () => locals.current.forEach((u) => URL.revokeObjectURL(u)), []);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    try {
      const up = await Promise.all(
        [...files].slice(0, 10 - media.length).map(async (f) => {
          const r = await api.upload(f, f.name);
          const local = URL.createObjectURL(f);
          locals.current.push(local);
          return { ...r, local };
        }),
      );
      setMedia((m) => [...m, ...up]);
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setUploading(false);
    }
  }

  async function write() {
    setWriting(true);
    setDrafts(null);
    try {
      const first = await api.captions(storeId!, { memo, media: media.map((m) => m.url), channels });
      const r = await waitJob(first as AiJobState<CaptionDraft[]>);
      if (r.status === 'done' && r.result) {
        setDrafts(r.result);
        choose(r.result, 0);
      } else toast('AI 가 바빠요. 준비되면 알림으로 알려 드릴게요');
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setWriting(false);
    }
  }

  function choose(list: CaptionDraft[], i: number) {
    setPick(i);
    setCaption(list[i].caption);
    setTags(list[i].hashtags);
  }

  /** 템플릿을 입힌 결과를 올린다. 사진: 사진 + 틀 + 글자를 한 장으로. 영상: 틀 + 글자만 투명 PNG 로 올리고 서버가 영상에 입힌다 */
  async function applyTemplate(): Promise<PostMediaInput[]> {
    if (!tpl) return media.map((m) => ({ url: m.url, kind: m.kind }));
    const storeName = store?.name ?? '';
    const frame = tpl.frameUrl ? await loadImage(tpl.frameUrl).catch(() => null) : null;
    let overlay: string | null = null;
    const out: PostMediaInput[] = [];
    for (const [i, m] of media.entries()) {
      setStage(`템플릿 입히는 중 ${i + 1}/${media.length}`);
      if (m.kind === 'image') {
        const img = await loadImage(m.local, false);
        const c = await renderTemplate({ template: tpl, media: img, frame, texts, storeName });
        const r = await api.upload(await canvasBlob(c, 'image/jpeg', 0.92), 'post.jpg');
        out.push({ url: r.url, kind: 'image', sourceUrl: m.url, ratio: tpl.ratio });
      } else {
        if (!overlay) {
          const c = await renderTemplate({ template: tpl, frame, texts, storeName });
          overlay = (await api.upload(await canvasBlob(c, 'image/png'), 'overlay.png')).url;
        }
        out.push({ url: m.url, kind: 'video', sourceUrl: m.url, overlayUrl: overlay, ratio: tpl.ratio });
      }
    }
    return out;
  }

  async function submit() {
    setSaving(true);
    try {
      const items = await applyTemplate();
      setStage('올리는 중');
      await api.createPost(storeId!, {
        memo,
        caption,
        hashtags: tags,
        media: items,
        channels,
        templateId: tpl?.id ?? null,
        templateTexts: tpl ? texts : null,
        scheduledAt: when === 'later' ? new Date(at).toISOString() : null,
      });
      invalidate(`posts:${storeId}`);
      toast(when === 'later' ? '예약했어요' : hasVideo && tpl ? '영상에 템플릿을 입혀서 올려요. 몇 분 걸릴 수 있어요' : '올리는 중이에요. 1분 안에 게시돼요', { tone: 'ok' });
      router.push('/posts');
    } catch (e) {
      toast((e as Error).message, { tone: 'bad' });
    } finally {
      setSaving(false);
      setStage('');
    }
  }

  const canWrite = memo.trim().length > 0 || media.length > 0;
  const canSubmit = caption.trim().length > 0 && channels.length > 0 && media.length > 0;

  return (
    <div>
      <PageHeader title="AI 게시글 만들기" sub="사진과 한 줄 메모면 AI 가 캡션을 3가지로 써요" back="/posts" />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        <div className="flex flex-col gap-4">
          <Step n={1} title="사진 · 영상" done={media.length > 0}>
            <div className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5">
              {media.map((m, i) => (
                <div key={m.url} className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-muted">
                  {m.kind === 'video' ? <video src={m.local} className="size-full object-cover" muted /> : <img src={m.local} alt="" className="size-full object-cover" />}
                  <button onClick={() => setMedia((v) => v.filter((_, k) => k !== i))} className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-black/55 text-white" aria-label="빼기">
                    <X className="size-3.5" />
                  </button>
                  {i === 0 && <span className="absolute bottom-1 left-1 rounded bg-black/55 px-1.5 text-[10px] font-semibold text-white">대표</span>}
                </div>
              ))}
              {media.length < 10 && (
                <button onClick={() => fileRef.current?.click()} className="flex size-24 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line-strong text-ink-3 hover:border-brand hover:text-brand">
                  {uploading ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-6" />}
                  <span className="text-xs font-semibold">{media.length}/10</span>
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
          </Step>

          <Step n={2} title="템플릿" done={!!tpl}>
            {!media.length ? (
              <p className="text-[13px] text-ink-3">사진이나 영상을 먼저 올리면 어울리는 템플릿을 보여 드려요.</p>
            ) : (
              <>
                <div className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
                  <button
                    onClick={() => setTplId(null)}
                    className={cn('flex w-28 shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-center transition', !tpl ? 'border-brand bg-brand-soft/60 ring-2 ring-brand/15' : 'border-line')}
                    aria-pressed={!tpl}
                  >
                    <Ban className="size-5 text-ink-3" />
                    <span className="text-[13px] font-bold">원본 그대로</span>
                  </button>
                  {usable.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setTplId(t.id)}
                      className={cn('w-28 shrink-0 overflow-hidden rounded-xl border text-left transition', tplId === t.id ? 'border-brand ring-2 ring-brand/15' : 'border-line')}
                      aria-pressed={tplId === t.id}
                    >
                      <TemplatePreview template={t} media={media[0]} texts={{}} storeName={store?.name ?? ''} className="w-full" />
                      <span className="block truncate px-2 pt-1.5 text-[12px] font-bold">{t.name}</span>
                      <span className="block px-2 pb-2 text-[11px] text-ink-3">{t.ratio}</span>
                    </button>
                  ))}
                </div>
                {tpl && tpl.slots.length > 0 && (
                  <div className="mt-3 flex flex-col gap-2">
                    {tpl.slots.map((sl) => (
                      <label key={sl.key} className="block">
                        <span className="mb-1 block text-[13px] font-semibold text-ink-2">{sl.label}</span>
                        <Input
                          value={texts[sl.key] ?? ''}
                          maxLength={sl.maxLength}
                          onChange={(e) => setTexts((v) => ({ ...v, [sl.key]: e.target.value }))}
                          placeholder={sl.key === 'storeName' ? store?.name ?? sl.placeholder : sl.placeholder}
                        />
                      </label>
                    ))}
                  </div>
                )}
                {tpl && <TemplatePreview template={tpl} media={media[0]} texts={texts} storeName={store?.name ?? ''} className="mx-auto mt-3 w-full max-w-[260px] overflow-hidden rounded-xl lg:hidden" />}
                {tpl && hasVideo && <p className="mt-2 text-xs text-ink-3">영상은 올린 뒤 서버에서 {tpl.ratio} 로 맞추고 템플릿을 입혀요 (최대 3분).</p>}
              </>
            )}
          </Step>

          <Step n={3} title="무엇에 대한 글인가요?" done={memo.trim().length > 0}>
            <Input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="예: 신메뉴 매운 갈비찜, 이번 주 금요일까지 10% 할인" />
            <div className="scrollbar-none -mx-5 mt-3 flex gap-1.5 overflow-x-auto px-5">
              {IDEAS.map((i) => (
                <Chip key={i} onClick={() => setMemo(i)} active={memo === i}>
                  {i}
                </Chip>
              ))}
            </div>
          </Step>

          <Step n={4} title="어디에 올릴까요?" done={places.ig || places.th}>
            <div className="grid grid-cols-2 gap-2">
              {PLACES.map((p) => {
                const ok = connected(p.key);
                const on = ok && places[p.key];
                return (
                  <button
                    key={p.key}
                    disabled={!ok}
                    onClick={() => togglePlace(p.key)}
                    className={cn('rounded-xl border p-3 text-left transition disabled:opacity-45', on ? 'border-brand bg-brand-soft/60 ring-2 ring-brand/15' : 'border-line hover:border-line-strong')}
                  >
                    <span className="flex items-center justify-between text-[14px] font-bold">
                      {p.label}
                      {on && <Check className="size-4 text-brand" strokeWidth={3} />}
                    </span>
                    <span className="text-xs text-ink-3">{ok ? (conns.data?.find((c) => c.channel === p.key)?.account ?? '연결됨') : '연결 필요'}</span>
                  </button>
                );
              })}
            </div>
            {conns.data && (!connected('ig') || !connected('th')) && (
              <Link href="/settings/connections" className="mt-3 inline-block text-[13px] font-semibold text-brand">
                {!connected('ig') ? '인스타그램' : '스레드'} 연결하기 →
              </Link>
            )}
          </Step>

          <Step n={5} title="어떻게 올릴까요?" done={channels.length > 0}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CHANNELS.map((c) => {
                const ok = connected(c.needs) && places[c.needs];
                const on = channels.includes(c.key);
                return (
                  <button
                    key={c.key}
                    disabled={!ok}
                    onClick={() => {
                      touchedChannels.current = true;
                      if (c.key === 'th') togglePlace('th');
                      else setIgKinds((v) => (on ? v.filter((x) => x !== c.key) : [...v, c.key as IgKind]));
                    }}
                    className={cn('rounded-xl border p-3 text-left transition disabled:opacity-45', on ? 'border-brand bg-brand-soft/60 ring-2 ring-brand/15' : 'border-line hover:border-line-strong')}
                  >
                    <span className="flex items-center justify-between text-[14px] font-bold">
                      {POST_CHANNEL_LABEL[c.key]}
                      {on && <Check className="size-4 text-brand" strokeWidth={3} />}
                    </span>
                    <span className="text-xs text-ink-3">{ok ? c.hint : c.needs === 'th' ? '스레드를 고르면' : '인스타를 고르면'}</span>
                  </button>
                );
              })}
            </div>
          </Step>

          <Step n={6} title="캡션" done={caption.trim().length > 0}>
            {!drafts && !writing && (
              <Button block size="lg" variant="soft" onClick={write} disabled={!canWrite}>
                <Sparkles className="size-4" /> AI 로 캡션 3개 만들기
              </Button>
            )}
            {writing && (
              <div className="flex flex-col items-center gap-2 rounded-2xl bg-brand-soft/50 py-8 text-center">
                <Loader2 className="size-6 animate-spin text-brand" />
                <p className="text-sm font-semibold text-brand-ink">{store?.name} 말투로 쓰고 있어요</p>
                <p className="text-xs text-ink-3">보통 10~30초 걸려요</p>
              </div>
            )}
            {drafts && (
              <>
                <div className="scrollbar-none -mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-1">
                  {drafts.map((d, i) => (
                    <button
                      key={i}
                      onClick={() => choose(drafts, i)}
                      className={cn('w-64 shrink-0 snap-start rounded-2xl border p-3.5 text-left transition', pick === i ? 'border-brand bg-brand-soft/50 ring-2 ring-brand/15' : 'border-line hover:border-line-strong')}
                    >
                      <span className="text-xs font-bold text-brand">{d.title}</span>
                      <span className="mt-1 line-clamp-4 block text-[13px] leading-relaxed whitespace-pre-wrap text-ink-2">{d.caption}</span>
                    </button>
                  ))}
                </div>
                <Textarea className="mt-3" rows={6} value={caption} onChange={(e) => setCaption(e.target.value)} />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {tags.map((t) => (
                    <button key={t} onClick={() => setTags((v) => v.filter((x) => x !== t))} className="inline-flex items-center gap-1 rounded-full bg-info-soft px-2.5 py-1 text-xs font-semibold text-info">
                      #{t} <X className="size-3" />
                    </button>
                  ))}
                  <button onClick={write} className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs font-semibold text-ink-2">
                    <Sparkles className="size-3" /> 다시 쓰기
                  </button>
                </div>
              </>
            )}
          </Step>

          <Step n={7} title="언제 올릴까요?">
            <div className="grid grid-cols-2 gap-2">
              {(['now', 'later'] as const).map((w) => (
                <button key={w} onClick={() => setWhen(w)} className={cn('h-12 rounded-xl border text-[14px] font-bold transition', when === w ? 'border-brand bg-brand-soft/60 text-brand-ink' : 'border-line text-ink-2')}>
                  {w === 'now' ? '지금 바로' : '예약'}
                </button>
              ))}
            </div>
            {when === 'later' && <Input type="datetime-local" className="mt-3" value={at} onChange={(e) => setAt(e.target.value)} />}
          </Step>

          <div className="pb-safe sticky bottom-[calc(62px+var(--lite-safe-bottom,env(safe-area-inset-bottom)))] z-20 -mx-4 border-t border-line bg-canvas/90 px-4 py-3 backdrop-blur-xl lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <Button block size="lg" disabled={!canSubmit} loading={saving} onClick={submit}>
              {!saving && <Send className="size-4" />}
              {saving && stage ? stage : when === 'later' ? '예약하기' : '지금 올리기'}
            </Button>
            {!canSubmit && <p className="mt-1.5 text-center text-xs text-ink-3">사진 · 채널 · 캡션이 있어야 올릴 수 있어요</p>}
          </div>
        </div>

        {/* 미리보기 */}
        <div className="hidden lg:block">
          <div className="sticky top-8">
            <p className="mb-2 text-[13px] font-semibold text-ink-3">인스타그램 미리보기</p>
            <Card className="overflow-hidden">
              <div className="flex items-center gap-2.5 p-3">
                <Avatar name={store?.name ?? null} size={32} />
                <span className="text-[13px] font-bold">{store?.name}</span>
              </div>
              <TemplatePreview template={tpl} media={media[0] ?? null} texts={texts} storeName={store?.name ?? ''} />
              <div className="flex gap-3.5 px-3 pt-3 text-ink">
                <Heart className="size-6" />
                <MessageCircle className="size-6" />
                <Send className="size-6" />
                <Bookmark className="ml-auto size-6" />
              </div>
              <p className="line-clamp-6 px-3 pt-2 pb-4 text-[13px] leading-relaxed whitespace-pre-wrap">
                <span className="font-bold">{store?.name} </span>
                {caption || <span className="text-ink-3">캡션이 여기 보여요</span>}
                {tags.length > 0 && <span className="text-info">{'\n' + tags.map((t) => `#${t}`).join(' ')}</span>}
              </p>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
