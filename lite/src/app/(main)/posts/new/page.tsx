'use client';

import { MAX_HASHTAGS, type AiJobState, type CaptionDraft, type Connection, type PostMediaInput, type PostTemplate, type Store } from '@lite/shared';
import { AlertTriangle, Ban, Bookmark, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Field, Heart, ImageIcon, ImagePlus, Input, MessageCircle, Pick, Plus, Refresh, Send, Skeleton, Sparkles, X, canvasBlob, cn, loadImage, renderTemplate, useToast, type LiteIcon } from '@lite/ui';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PostComposer } from '@/components/post-composer/composer';
import type { PcAdapter, PcDraftText, PcIcon, PcMedia, PcState, PcStore } from '@/components/post-composer/types';
import { readDraft, writeDraft, emptyState } from '@/components/post-composer/draft';
import { TemplatePreview } from '@/components/template-preview';
import { api, waitJob, type NewPost } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { postDraftKey } from '@/lib/post-draft';
import { invalidate, useQuery } from '@/lib/query';

/** 게시글 만들기. 화면은 components/post-composer (안성깍두기와 같은 파일)이고, 여기서는 라이트의 매장 · AI · 템플릿 · 올리기를 잇는다 */
export default function NewPostPage() {
  return (
    <Suspense>
      <Composer />
    </Suspense>
  );
}

const ICON: Record<PcIcon, LiteIcon> = {
  image: ImageIcon,
  up: ImagePlus,
  x: X,
  chevL: ChevronLeft,
  chevR: ChevronRight,
  chevD: ChevronDown,
  check: Check,
  alert: AlertTriangle,
  ai: Sparkles,
  refresh: Refresh,
  clock: Clock,
  heart: Heart,
  reply: MessageCircle,
  send: Send,
  save: Bookmark,
  plus: Plus,
};

/** 주소 → 동네 이름. 특별시 · 광역시는 구, 그 밖은 시 · 군 (한 글자가 되면 그대로 둔다: 중구) */
function areaOf(address: string) {
  const T = address.split(/\s+/).filter(Boolean);
  const big = /^(서울|부산|대구|인천|광주|대전|울산)/.test(T[0] ?? '');
  const x = T.slice(1).find((t) => (big ? /[구군]$/ : /[시군]$/).test(t) && t.length > 1) ?? T.find((t) => /[시군구]$/.test(t) && t.length > 1) ?? '';
  return x.length > 2 ? x.slice(0, -1) : x;
}
const toStore = (s: Store, conns: Connection[] | null): PcStore => {
  const c = (k: 'ig' | 'th') => conns?.find((x) => x.channel === k && x.status === 'connected');
  return {
    id: s.id,
    name: s.name,
    short: s.name,
    handle: (c('ig')?.account ?? c('th')?.account ?? '').replace(/^@/, ''),
    ig: !!c('ig'),
    th: !!c('th'),
    vars: { 매장: s.name, 지역: areaOf(s.address) },
  };
};
const VARS = ['매장', '지역'];
const fill = (t: string, s: PcStore) => t.replace(/\{(매장|지역)\}/g, (_, k: string) => s.vars[k] ?? '');

/** AI 는 매장 하나를 두고 쓴다. 그 매장 이름 · 동네를 바뀌는 말로 되돌려 두면, 나중에 매장을 더 골라도 매장마다 맞게 채워진다 */
function toCommon(d: CaptionDraft, stores: PcStore[]): PcDraftText {
  const s = stores[0];
  const g = (t: string) => {
    if (!s) return t;
    const v = t.split(s.name).join('{매장}');
    return s.vars.지역.length > 1 ? v.split(s.vars.지역).join('{지역}') : v;
  };
  return { title: d.title, text: g(d.caption), tags: d.hashtags.slice(0, MAX_HASHTAGS).map(g) };
}

type Ext = { tplId?: string | null; texts?: Record<string, string>; aiTitle?: string; tplOpen?: boolean };
const ext = (s: PcState) => s.ext as Ext;

function usableTpls(all: PostTemplate[], md: PcMedia[]) {
  const vid = md.some((m) => m.type === 'video');
  const img = md.some((m) => m.type === 'image');
  return all.filter((t) => (!vid || t.kinds.includes('video')) && (!img || t.kinds.includes('image')));
}

/** 사진 꾸미기: 템플릿을 고르고 글자를 넣는다 (접어 둔다) */
function MediaTools({ s, patch, store, tpls }: { s: PcState; patch: (v: Record<string, unknown>) => void; store: PcStore; tpls: PostTemplate[] }) {
  const L = usableTpls(tpls, s.md);
  const e = ext(s);
  const tpl = L.find((t) => t.id === e.tplId) ?? null;
  const m = s.md[0];
  if (!L.length || !m) return null;
  const local = { local: m.src, kind: m.type, url: m.url ?? m.src };
  return (
    <div className="mt-3">
      <button type="button" className="pc-btn pc-sm" aria-expanded={!!e.tplOpen} onClick={() => patch({ tplOpen: !e.tplOpen })}>
        사진 꾸미기{tpl ? ` · ${tpl.name}` : ''}
        <ChevronDown className={cn('size-4 transition-transform', e.tplOpen && 'rotate-180')} />
      </button>
      {e.tplOpen && (
        <>
          <div className="scrollbar-none mt-3 flex gap-2 overflow-x-auto pb-1">
            <Pick on={!tpl} onClick={() => patch({ tplId: null })} className="flex w-28 shrink-0 flex-col items-center justify-center gap-2 p-3">
              <Ban className="size-5 text-ink-2" />
              <span className="text-sm font-medium">원본 그대로</span>
            </Pick>
            {L.map((t) => (
              <Pick key={t.id} on={tpl?.id === t.id} onClick={() => patch({ tplId: t.id, texts: withTitle(t, e) })} className="flex w-28 shrink-0 flex-col justify-start p-2">
                <TemplatePreview template={t} media={local} texts={{}} storeName={store.name} className="w-full overflow-hidden rounded-lg" />
                <span className="mt-2 block truncate px-1 text-sm font-medium">{t.name}</span>
                <span className="block px-1 pb-1 text-xs text-ink-2">{t.ratio}</span>
              </Pick>
            ))}
          </div>
          {tpl && tpl.slots.length > 0 && (
            <div className="mt-4 flex flex-col gap-4">
              {tpl.slots.map((sl) => (
                <Field key={sl.key} label={sl.label}>
                  <Input
                    value={e.texts?.[sl.key] ?? ''}
                    maxLength={sl.maxLength}
                    onChange={(v) => patch({ texts: { ...e.texts, [sl.key]: v.target.value } })}
                    placeholder={sl.key === 'storeName' ? store.name : sl.placeholder}
                  />
                </Field>
              ))}
            </div>
          )}
          {tpl && s.md.some((x) => x.type === 'video') && <p className="mt-2 text-xs text-ink-2">영상은 올린 뒤 서버에서 {tpl.ratio}로 맞추고 템플릿을 입혀요 (최대 3분).</p>}
        </>
      )}
    </div>
  );
}
/** 템플릿에 제목 칸이 있으면 고른 초안의 제목을 넣는다 (직접 고친 제목은 그대로) */
function withTitle(t: PostTemplate | null | undefined, e: Ext, title = e.aiTitle ?? '') {
  const sl = t?.slots.find((x) => x.key === 'title');
  const cur = e.texts?.title ?? '';
  if (!sl || !title || (cur && cur !== cut(e.aiTitle ?? '', sl.maxLength))) return e.texts ?? {};
  return { ...e.texts, title: cut(title, sl.maxLength) };
}
const cut = (v: string, n?: number) => (n ? v.slice(0, n) : v);

/** 템플릿을 입힌 결과를 올린다. 사진: 사진 + 틀 + 글자를 한 장으로. 영상: 틀 + 글자만 투명 PNG 로 올리고 서버가 영상에 입힌다 */
async function applyTemplate(tpl: PostTemplate | null, md: PcMedia[], texts: Record<string, string>, storeName: string, onStage: (t: string) => void): Promise<PostMediaInput[]> {
  if (!tpl) return md.map((m) => ({ url: m.url!, kind: m.type }));
  const frame = tpl.frameUrl ? await loadImage(tpl.frameUrl).catch(() => null) : null;
  let overlay: string | null = null;
  const out: PostMediaInput[] = [];
  for (const [i, m] of md.entries()) {
    onStage(`템플릿 입히는 중 ${i + 1}/${md.length}`);
    if (m.type === 'image') {
      // 이어 쓰는 글은 기기 안 사진이 없어 저장소에서 받는다 (loadImage 가 우리 서버를 거친다)
      const c = await renderTemplate({ template: tpl, media: await loadImage(m.src), frame, texts, storeName });
      const r = await api.upload(await canvasBlob(c, 'image/jpeg', 0.92), 'post.jpg');
      out.push({ url: r.url, kind: 'image', sourceUrl: m.url, ratio: tpl.ratio });
    } else {
      if (!overlay) {
        const c = await renderTemplate({ template: tpl, frame, texts, storeName });
        overlay = (await api.upload(await canvasBlob(c, 'image/png'), 'overlay.png')).url;
      }
      out.push({ url: m.url!, kind: 'video', sourceUrl: m.url, overlayUrl: overlay, ratio: tpl.ratio });
    }
  }
  return out;
}

function Composer() {
  const { stores, storeId, store, me, setStoreId } = useApp();
  const router = useRouter();
  const sp = useSearchParams();
  const toast = useToast();
  const tpls = useQuery('post-templates', () => api.postTemplates());
  const key = postDraftKey(me?.id);

  // 매장마다 인스타 · 스레드 연결을 읽는다. 못 읽은 매장은 연결 안 됨으로 두지 않고 다시 읽게 한다
  const ids = stores.map((s) => s.id).join(',');
  const [conns, setConns] = useState<Record<string, Connection[]> | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    if (!ids) return;
    setErr('');
    Promise.all(ids.split(',').map(async (id) => [id, await api.connections(id)] as const))
      .then((L) => setConns(Object.fromEntries(L)))
      .catch((e: Error) => setErr(e.message));
  }, [ids]);
  useEffect(load, [load]);

  // 알림에서 온 주소(?job=): AI 가 다 쓴 글을 쓰던 글에 이어 받는다
  const job = sp.get('job');
  const linked = useRef(false);
  if (job && key && storeId && !linked.current && typeof window !== 'undefined') {
    linked.current = true;
    const d = readDraft(key);
    if (!d?.drafts) writeDraft(key, { ...(d ?? { ...emptyState(), sel: [storeId] }), job });
  }

  const tagTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const list = useMemo(() => (conns ? stores.map((s) => toStore(s, conns[s.id] ?? null)) : []), [stores, conns]);
  const all = tpls.data ?? [];

  if (err)
    return (
      <div className="py-12 text-center">
        <p className="text-base font-semibold">채널 연결을 불러오지 못했어요</p>
        <p className="mt-1 text-sm text-ink-2">{err}</p>
        <button className="mt-4 h-10 rounded-xl bg-muted px-4 text-sm font-medium hover:bg-hover" onClick={load}>
          다시 불러오기
        </button>
      </div>
    );
  if (!list.length || !conns || !key || !storeId || !store)
    return (
      <div className="flex flex-col gap-5">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-52" />
        <Skeleton className="h-52" />
      </div>
    );

  const tplOf = (s: PcState) => usableTpls(all, s.md).find((t) => t.id === ext(s).tplId) ?? null;
  const drafts = async (r: AiJobState<CaptionDraft[]>, L: PcStore[]) => {
    const x = await waitJob(r);
    if (x.status === 'done' && x.result?.length) return x.result.map((d) => toCommon(d, L));
    throw new Error(x.status === 'failed' ? (x.error ?? '글을 쓰지 못했어요. 다시 눌러 주세요') : '글이 밀려 있어요. 준비되면 알림으로 알려 드릴게요');
  };

  const adapter: PcAdapter = {
    skin: 'lite',
    phoneMax: 1023,
    draftKey: key,
    stores: list,
    firstSel: [storeId],
    vars: VARS,
    fill,
    defaultTags: (store.tone.postTags ?? []).slice(0, MAX_HASHTAGS),
    onTags: (v) => {
      // 넣고 빼면 매장 설정에 바로 저장해서 다음 게시글 · AI 초안에도 쓴다
      if (tagTimer.current) clearTimeout(tagTimer.current);
      tagTimer.current = setTimeout(() => {
        const t = v.map((x) => fill(x, list.find((s) => s.id === storeId)!));
        api
          .updateStore(storeId, { tone: { postTags: t } })
          .then(() => invalidate('stores'))
          .catch((e: Error) => toast(`해시태그를 저장하지 못했어요. ${e.message}`, { tone: 'bad' }));
      }, 400);
    },
    thTags: true,
    icon: (n, small, cls) => {
      const I = ICON[n];
      return <I className={cn('pc-i', small && 'pc-s', cls)} aria-hidden />;
    },
    toast: (t, bad) => toast(t, bad ? { tone: 'bad' } : undefined),
    upload: async (f) => {
      const r = await api.upload(f, f.name);
      return { id: r.url, url: r.url };
    },
    past: async () => {
      const seen = new Set<string>();
      return (await api.posts(storeId)).flatMap((p) =>
        p.media.flatMap((m): PcMedia[] => {
          const url = m.sourceUrl || m.url;
          if (!url || seen.has(url)) return [];
          seen.add(url);
          return [{ key: url, id: url, url, src: url, type: m.kind }];
        }),
      );
    },
    write: async (c, onJob) => {
      const r = (await api.captions(c.stores[0].id, { memo: c.memo || c.text.slice(0, 500), media: c.md.map((m) => m.url!), channels: c.channels })) as AiJobState<CaptionDraft[]>;
      onJob(r.id);
      return drafts(r, c.stores);
    },
    resume: async (id, L) => drafts(await api.aiJob<CaptionDraft[]>(id), L),
    rewrite: async (c) => {
      const memo = (c.memo || c.text).slice(0, 500);
      const L = await Promise.allSettled(
        c.stores.map(async (s) => {
          const r = (await api.captions(s.id, { memo: fill(memo, s), media: c.md.map((m) => m.url!), channels: c.channels })) as AiJobState<CaptionDraft[]>;
          const x = await waitJob(r);
          if (x.status !== 'done' || !x.result?.[0]) throw new Error('글을 쓰지 못했어요. 다시 눌러 주세요');
          return [s.id, x.result[0].caption] as const;
        }),
      );
      const ok = L.flatMap((x) => (x.status === 'fulfilled' ? [x.value] : []));
      const bad = L.find((x) => x.status === 'rejected');
      if (!ok.length && bad) throw bad.reason as Error;
      return Object.fromEntries(ok);
    },
    rewriteNote: (n) => `'매장마다 다르게'는 AI 글을 ${n}번 써요.`,
    writeNote: '보통 10~30초 걸려요. 다른 화면에 다녀와도 이어서 받아요',
    submit: async (c) => {
      const tpl = tplOf(c.state);
      const texts = ext(c.state).texts ?? {};
      const md = c.state.md.filter((m) => m.id);
      const done = new Set(c.state.done ?? []);
      const out: { id: string; error?: string }[] = [];
      // 매장 이름이 들어간 템플릿은 매장마다 다시 입힌다. 같은 결과는 한 번만 만든다
      const cache = new Map<string, Promise<PostMediaInput[]>>();
      const perStore = !!tpl && tpl.slots.some((x) => x.key === 'storeName') && !texts.storeName;
      for (const [i, s] of c.stores.entries()) {
        const at = c.stores.length > 1 ? ` ${i + 1}/${c.stores.length}` : '';
        try {
          const k = perStore ? s.id : 'all';
          if (!cache.has(k)) cache.set(k, applyTemplate(tpl, md, texts, s.name, c.onStage));
          const media = await cache.get(k)!.catch((e: Error) => {
            cache.delete(k);
            throw e;
          });
          c.onStage(`${c.at ? '예약하는 중' : '올리는 중'}${at}`);
          const ig = s.ig ? c.channels.filter((x) => x !== 'th') : [];
          const th = c.channels.includes('th') && s.th;
          const igText = c.text(s, 'ig');
          const thText = c.text(s, 'th');
          const base = { memo: c.state.memo, hashtags: c.tags(s), media, templateId: tpl?.id ?? null, templateTexts: tpl ? texts : null, scheduledAt: c.at?.toISOString() ?? null };
          // 게시글 하나에는 글이 하나다. 스레드 글을 따로 고쳤을 때만 둘로 나눠 올린다
          const half = done.has(`${s.id}:ig`) || done.has(`${s.id}:th`);
          const same = !half && (!ig.some((x) => x !== 'story') || igText === thText);
          const jobs: [string, NewPost][] = [];
          if (ig.length) jobs.push(['ig', { ...base, caption: same && th ? thText : igText, channels: th && same ? [...ig, 'th'] : ig }]);
          if (th && (!ig.length || !same)) jobs.push(['th', { ...base, caption: thText, channels: ['th'] }]);
          for (const [part, v] of jobs) {
            const id = `${s.id}:${part}`;
            if (done.has(id)) continue;
            await api.createPost(s.id, v);
            c.onDone(id);
          }
          out.push({ id: s.id });
        } catch (e) {
          out.push({ id: s.id, error: (e as Error).message });
        }
        invalidate(`posts:${s.id}`);
      }
      return out;
    },
    onConnect: (s) => {
      setStoreId(s.id);
      router.push('/settings/connections');
    },
    onExit: () => router.push('/posts'),
    mediaTools: (s, patch, x) => <MediaTools s={s} patch={patch} store={x} tpls={all} />,
    cover: (s, x) => {
      const m = s.md[0];
      const t = tplOf(s);
      return t ? <TemplatePreview template={t} media={{ local: m.src, kind: m.type, url: m.url ?? m.src }} texts={ext(s).texts ?? {}} storeName={x.name} className="w-full" /> : null;
    },
    onPick: (d, e) => ({ ...e, aiTitle: d.title, texts: withTitle(all.find((t) => t.id === (e as Ext).tplId), e as Ext, d.title) }),
  };
  return <PostComposer a={adapter} memo={sp.get('memo') ?? ''} />;
}
