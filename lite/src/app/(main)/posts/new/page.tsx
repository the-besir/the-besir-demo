'use client';

import { POST_CHANNEL_LABEL, type AiJobState, type CaptionDraft, type PostChannel, type PostMediaInput, type PostTemplate } from '@lite/shared';
import { ChevronRight, Refresh, Pick, Field, Segmented, Avatar, Button, Card, Chip, Input, Textarea, canvasBlob, cn, loadImage, renderTemplate, useToast, Ban, Bookmark, Check, Heart, ImagePlus, Loader, MessageCircle, Send, Sparkles, X } from '@lite/ui';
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

/** 순서대로 하나씩. 다 채우면 번호 자리가 체크로 바뀐다 */
function Step({ n, title, children, done }: { n: number; title: string; children: React.ReactNode; done?: boolean }) {
  return (
    <Card first={n === 1}>
      <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
        <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full text-label font-medium', done ? 'bg-brand text-brand-on' : 'bg-muted text-ink-2')}>{done ? <Check className="size-4" /> : n}</span>
        {title}
      </h2>
      {children}
    </Card>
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
      <PageHeader title="AI 게시글 만들기" sub="사진과 한 줄 메모면 AI 가 글을 3가지로 써요" back="/posts" />
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <div className="flex min-w-0 flex-col lg:gap-5">
          <Step n={1} title="사진 · 영상" done={media.length > 0}>
            <div className="scrollbar-none -mx-4 lg:-mx-7 flex gap-2 overflow-x-auto px-4 lg:px-7">
              {media.map((m, i) => (
                <div key={m.url} className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-muted">
                  {m.kind === 'video' ? <video src={m.local} className="size-full object-cover" muted /> : <img src={m.local} alt="" className="size-full object-cover" />}
                  <button onClick={() => setMedia((v) => v.filter((_, k) => k !== i))} className="absolute top-1 right-1 flex size-7 items-center justify-center rounded-full bg-black/60 text-white after:absolute after:-inset-2" aria-label="빼기">
                    <X className="size-4" />
                  </button>
                  {i === 0 && <span className="absolute bottom-1 left-1 rounded-[6px] bg-black/60 px-2 text-xs font-medium text-white">대표</span>}
                </div>
              ))}
              {media.length < 10 && (
                <button onClick={() => fileRef.current?.click()} className="flex size-24 shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-tile text-ink-2 hover:bg-tile-hover hover:text-ink">
                  {uploading ? <Loader className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
                  <span className="text-xs font-medium tabular">{media.length ? `${media.length} / 10` : '올리기'}</span>
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
          </Step>

          <Step n={2} title="템플릿" done={!!tpl}>
            {!media.length ? (
              <p className="text-sm text-ink-2">사진이나 영상을 먼저 올리면 어울리는 템플릿을 보여 드려요.</p>
            ) : (
              <>
                <div className="scrollbar-none -mx-4 lg:-mx-7 flex gap-2 overflow-x-auto px-4 lg:px-7 pb-1">
                  <Pick on={!tpl} onClick={() => setTplId(null)} className="flex w-32 shrink-0 flex-col items-center justify-center gap-2 p-3">
                    <Ban className="size-5 text-ink-2" />
                    <span className="text-sm font-medium">원본 그대로</span>
                  </Pick>
                  {usable.map((t) => (
                    <Pick key={t.id} on={tplId === t.id} onClick={() => setTplId(t.id)} className="flex w-32 shrink-0 flex-col justify-start p-2">
                      <TemplatePreview template={t} media={media[0]} texts={{}} storeName={store?.name ?? ''} className="w-full overflow-hidden rounded-lg" />
                      <span className="mt-2 block truncate px-1 text-sm font-medium">{t.name}</span>
                      <span className="block px-1 pb-1 text-xs text-ink-2">{t.ratio}</span>
                    </Pick>
                  ))}
                </div>
                {tpl && tpl.slots.length > 0 && (
                  <div className="mt-5 flex flex-col gap-4">
                    {tpl.slots.map((sl) => (
                      <Field key={sl.key} label={sl.label}>
                        <Input
                          value={texts[sl.key] ?? ''}
                          maxLength={sl.maxLength}
                          onChange={(e) => setTexts((v) => ({ ...v, [sl.key]: e.target.value }))}
                          placeholder={sl.key === 'storeName' ? (store?.name ?? sl.placeholder) : sl.placeholder}
                        />
                      </Field>
                    ))}
                  </div>
                )}
                {tpl && <TemplatePreview template={tpl} media={media[0]} texts={texts} storeName={store?.name ?? ''} className="mx-auto mt-5 w-full max-w-[260px] overflow-hidden rounded-xl lg:hidden" />}
                {tpl && hasVideo && <p className="mt-2 text-xs text-ink-2">영상은 올린 뒤 서버에서 {tpl.ratio} 로 맞추고 템플릿을 입혀요 (최대 3분).</p>}
              </>
            )}
          </Step>

          <Step n={3} title="무엇에 대한 글인가요?" done={memo.trim().length > 0}>
            <Input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="예: 신메뉴 매운 갈비찜, 이번 주 금요일까지 10% 할인" />
            <div className="scrollbar-none -mx-4 lg:-mx-7 mt-3 flex gap-2 overflow-x-auto px-4 lg:px-7">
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
                  <Pick key={p.key} on={on} disabled={!ok} onClick={() => togglePlace(p.key)} className="p-4 pr-10">
                    <span className="block text-base font-medium">{p.label}</span>
                    <span className="mt-0.5 block truncate text-xs text-ink-2">{ok ? (conns.data?.find((c) => c.channel === p.key)?.account ?? '연결됨') : '연결 필요'}</span>
                  </Pick>
                );
              })}
            </div>
            {conns.data && (!connected('ig') || !connected('th')) && (
              <Link href="/settings/connections" className="mt-3 -mb-2 inline-flex h-11 items-center gap-1 text-sm font-medium lg:h-8">
                {!connected('ig') ? '인스타그램' : '스레드'} 연결하기 <ChevronRight className="size-4" />
              </Link>
            )}
          </Step>

          <Step n={5} title="어떻게 올릴까요?" done={channels.length > 0}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CHANNELS.map((c) => {
                const ok = connected(c.needs) && places[c.needs];
                const on = channels.includes(c.key);
                return (
                  <Pick
                    key={c.key}
                    on={on}
                    disabled={!ok}
                    onClick={() => {
                      touchedChannels.current = true;
                      if (c.key === 'th') togglePlace('th');
                      else setIgKinds((v) => (on ? v.filter((x) => x !== c.key) : [...v, c.key as IgKind]));
                    }}
                    className="p-4 pr-8"
                  >
                    <span className="block text-base font-medium">{POST_CHANNEL_LABEL[c.key]}</span>
                    <span className="mt-0.5 block text-xs text-ink-2">{ok ? c.hint : c.needs === 'th' ? '스레드를 고르면' : '인스타를 고르면'}</span>
                  </Pick>
                );
              })}
            </div>
          </Step>

          <Step n={6} title="글" done={caption.trim().length > 0}>
            {!drafts && !writing && (
              <Button block size="lg" variant="dark" onClick={write} disabled={!canWrite}>
                <Sparkles className="size-5" /> AI 로 글 3개 만들기
              </Button>
            )}
            {writing && (
              <div className="flex flex-col items-center gap-1 rounded-2xl bg-tile py-8 text-center">
                <Loader className="mb-1 size-5 animate-spin text-ink-2" />
                <p className="text-sm font-medium">{store?.name} 말투로 쓰고 있어요</p>
                <p className="text-xs text-ink-2">보통 10~30초 걸려요</p>
              </div>
            )}
            {drafts && (
              <>
                <div className="scrollbar-none -mx-4 lg:-mx-7 flex snap-x scroll-px-4 gap-2 lg:scroll-px-7 overflow-x-auto px-4 lg:px-7 pb-1">
                  {drafts.map((d, i) => (
                    <Pick key={i} on={pick === i} onClick={() => choose(drafts, i)} className="flex w-64 shrink-0 snap-start flex-col justify-start p-4">
                      <span className="block pr-8 text-sm font-semibold">{d.title}</span>
                      <span className="mt-1 line-clamp-4 text-sm whitespace-pre-wrap text-ink-2">{d.caption}</span>
                    </Pick>
                  ))}
                </div>
                <Textarea aria-label="올릴 글" className="mt-4" rows={6} value={caption} onChange={(e) => setCaption(e.target.value)} />
                <div className="mt-3 flex flex-wrap gap-2">
                  {tags.map((t) => (
                    <button key={t} onClick={() => setTags((v) => v.filter((x) => x !== t))} aria-label={`${t} 빼기`} className="relative inline-flex h-8 items-center gap-1 rounded-full bg-muted pr-2 pl-3 after:absolute after:-inset-y-1.5 after:inset-x-0 text-label text-ink hover:bg-hover">
                      #{t} <X className="size-4 text-ink-2" />
                    </button>
                  ))}
                </div>
                <Button variant="secondary" size="sm" className="mt-4" onClick={write}>
                  <Refresh className="size-4" /> 다시 쓰기
                </Button>
              </>
            )}
          </Step>

          <Step n={7} title="언제 올릴까요?">
            <Segmented
              full
              value={when}
              onChange={setWhen}
              options={[
                { value: 'now', label: '지금 바로' },
                { value: 'later', label: '예약' },
              ]}
            />
            {when === 'later' && <Input type="datetime-local" aria-label="예약 시각" className="mt-3" value={at} onChange={(e) => setAt(e.target.value)} />}
          </Step>

          <div className="sticky bottom-[calc(76px+var(--lite-safe-bottom,env(safe-area-inset-bottom,0px)))] z-20 -mx-4 bg-canvas px-4 py-3 lg:static lg:m-0 lg:p-0">
            {!canSubmit && <p className="mb-2 text-center text-xs text-ink-2">사진 · 올릴 곳 · 글이 있어야 올릴 수 있어요</p>}
            <Button block size="lg" disabled={!canSubmit} loading={saving} onClick={submit}>
              {saving && stage ? stage : when === 'later' ? '예약하기' : '지금 올리기'}
            </Button>
          </div>
        </div>

        {/* 미리보기 */}
        <div className="hidden lg:block">
          <div className="sticky top-8">
            <p className="mb-3 text-label font-medium text-ink-2">인스타그램 미리보기</p>
            <div className="overflow-hidden rounded-2xl ring-1 ring-line">
              <div className="flex items-center gap-2 p-3">
                <Avatar name={store?.name ?? null} size={32} />
                <span className="text-sm font-medium">{store?.name}</span>
              </div>
              <TemplatePreview template={tpl} media={media[0] ?? null} texts={texts} storeName={store?.name ?? ''} />
              <div className="flex gap-3 px-3 pt-3 text-ink">
                <Heart className="size-6" />
                <MessageCircle className="size-6" />
                <Send className="size-6" />
                <Bookmark className="ml-auto size-6" />
              </div>
              <p className="line-clamp-6 px-3 pt-2 pb-4 text-sm whitespace-pre-wrap">
                <span className="font-semibold">{store?.name} </span>
                {caption || <span className="text-ink-2">글이 여기 보여요</span>}
                {tags.length > 0 && <span className="text-info">{'\n' + tags.map((t) => `#${t}`).join(' ')}</span>}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
