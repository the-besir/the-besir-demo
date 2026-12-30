'use client';

/**
 * 사장님 앱 API. /api/* (BFF → server).
 * 경로는 docs/API.md.
 */
import { compressImage, compressedName } from '@lite/ui';
import type {
  AiJobState,
  Analytics,
  CaptionDraft,
  ChannelKey,
  ConsentKind,
  ConsentState,
  Connection,
  HomeSummary,
  InboxCounts,
  InboxItem,
  InboxQuery,
  Industry,
  Me,
  Payment,
  PlanKey,
  Post,
  PostChannel,
  PostMediaInput,
  PostTemplate,
  ProfileInput,
  SalesOrder,
  SalesRange,
  Store,
  Subscription,
  ToneTemplate,
} from '@lite/shared';
import { demoApi } from './demo';

export interface PlaceHit {
  placeId: string;
  name: string;
  address: string;
  category: string;
}

export interface NewPost {
  memo: string;
  caption: string;
  hashtags: string[];
  media: PostMediaInput[];
  channels: PostChannel[];
  scheduledAt: string | null;
  templateId?: string | null;
  templateTexts?: Record<string, string> | null;
}

export interface Api {
  me(): Promise<Me>;
  saveProfile(v: ProfileInput): Promise<Me>;
  /** 처음 연결: 스마트플레이스 네이버 계정 → 맥미니가 매장 목록을 읽어 매장을 만든다 */
  naverConnect(v: { username: string; password: string; newStore?: boolean }): Promise<{ store: Store; connection: Connection }>;
  toneTemplates(): Promise<ToneTemplate[]>;
  postTemplates(): Promise<PostTemplate[]>;
  stores(): Promise<Store[]>;
  searchPlaces(q: string): Promise<PlaceHit[]>;
  createStore(v: { name: string; industry: Industry; address: string; placeId: string | null }): Promise<Store>;
  updateStore(id: string, v: Partial<Omit<Store, 'tone'>> & { tone?: Partial<Store['tone']> }): Promise<Store>;
  home(storeId: string): Promise<HomeSummary>;
  analytics(storeId: string, days: number): Promise<Analytics>;
  /** 배달앱 매출. from · to 는 YYYY-MM-DD */
  sales(storeId: string, from: string, to: string): Promise<SalesRange>;
  salesOrders(storeId: string, date: string): Promise<{ orders: SalesOrder[] }>;
  inbox(storeId: string, q: InboxQuery): Promise<{ items: InboxItem[]; counts: InboxCounts }>;
  reply(itemId: string, body: string): Promise<InboxItem>;
  redraft(itemId: string, hint?: string): Promise<AiJobState>;
  bulkReply(storeId: string, ids: string[]): Promise<{ queued: number }>;
  collectNow(storeId: string, kind: 'review' | 'comment'): Promise<{ connections: number; comments: number; queued: number; errors: string[] }>;
  /** 저장소에 바로 올리기 (S3 presigned). 안 되면 서버로 (100MB 까지) */
  upload(file: Blob, name?: string): Promise<{ url: string; kind: 'image' | 'video' }>;
  captions(storeId: string, v: { memo: string; media: string[]; channels: PostChannel[] }): Promise<AiJobState<CaptionDraft[]>>;
  aiJob<T>(id: string): Promise<AiJobState<T>>;
  posts(storeId: string): Promise<Post[]>;
  createPost(storeId: string, v: NewPost): Promise<Post>;
  deletePost(id: string): Promise<void>;
  retryPost(id: string): Promise<Post>;
  connections(storeId: string): Promise<Connection[]>;
  connect(storeId: string, channel: ChannelKey, v: { username: string; password: string }): Promise<Connection>;
  connection(id: string): Promise<Connection>;
  answerChallenge(id: string, answer: string): Promise<Connection>;
  relogin(id: string): Promise<Connection>;
  disconnect(id: string): Promise<void>;
  oauthStart(channel: 'ig' | 'th', storeId: string): Promise<{ url: string | null; connection?: Connection }>;
  subscription(): Promise<Subscription>;
  payments(): Promise<Payment[]>;
  changePlan(plan: PlanKey, cycle: 'monthly' | 'yearly'): Promise<Subscription>;
  cancel(): Promise<Subscription>;
  resume(): Promise<Subscription>;
  /** 브랜드페이 등록 · 관리 창을 닫은 뒤 서버가 결제수단을 다시 읽는다 */
  syncBrandpay(): Promise<Subscription>;
  logout(): Promise<void>;
  consents(): Promise<ConsentState[]>;
  setConsent(kind: ConsentKind, agreed: boolean): Promise<ConsentState>;
  /** 탈퇴 (연결 · 구독 해지 · 개인정보 삭제). 앱 스토어는 앱 안에서 탈퇴할 수 있어야 한다 */
  deleteAccount(): Promise<void>;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body instanceof FormData ? undefined : { 'content-type': 'application/json' },
    body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });
  if (res.status === 401 && typeof window !== 'undefined' && !location.pathname.startsWith('/login')) {
    location.href = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/login`;
  }
  if (!res.ok) {
    const j = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const m = Array.isArray(j?.message) ? j.message[0] : j?.message;
    throw new ApiError(res.status, m ?? '잠시 후 다시 시도해 주세요');
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const qs = (o: Record<string, string | number | undefined>) =>
  '?' + Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');

const serverApi: Api = {
  me: () => call('GET', '/me'),
  saveProfile: (v) => call('PUT', '/me/profile', v),
  naverConnect: (v) => call('POST', '/naver/connect', v),
  toneTemplates: () => call('GET', '/templates/tone'),
  postTemplates: () => call('GET', '/templates/post'),
  stores: () => call('GET', '/stores'),
  searchPlaces: (q) => call('GET', `/places/search${qs({ q })}`),
  createStore: (v) => call('POST', '/stores', v),
  updateStore: (id, v) => call('PATCH', `/stores/${id}`, v),
  home: (id) => call('GET', `/stores/${id}/home`),
  analytics: (id, days) => call('GET', `/stores/${id}/analytics${qs({ days })}`),
  sales: (id, from, to) => call('GET', `/stores/${id}/sales${qs({ from, to })}`),
  salesOrders: (id, date) => call('GET', `/stores/${id}/sales/orders${qs({ date })}`),
  inbox: (id, q) => call('GET', `/stores/${id}/inbox${qs({ ...q })}`),
  reply: (itemId, body) => call('POST', `/inbox/${itemId}/reply`, { body }),
  redraft: (itemId, hint) => call('POST', `/inbox/${itemId}/redraft`, { hint }),
  bulkReply: (id, ids) => call('POST', `/stores/${id}/inbox/bulk-reply`, { ids }),
  collectNow: (id, kind) => call('POST', `/stores/${id}/inbox/collect`, { kind }),
  upload: async (original, name) => {
    // 사진은 올리기 전에 줄인다 (비용). 영상은 서버가 올린 뒤 압축한다
    const file = await compressImage(original);
    if (name && file !== original) name = compressedName(name, file);
    const mime = file.type || 'application/octet-stream';
    // 1) 저장소에 바로 (Vercel 중계는 4.5MB 로 막혀서 큰 영상은 이 길로만)
    const p = await call<{ uploadUrl: string | null; key?: string; headers?: Record<string, string> }>('POST', '/files/presign', { mime, size: file.size }).catch(() => null);
    if (p?.uploadUrl && p.key) {
      const r = await fetch(p.uploadUrl, { method: 'PUT', headers: p.headers, body: file }).catch(() => null);
      if (r?.ok) return call('POST', '/files/complete', { key: p.key, mime, size: file.size });
    }
    // 2) 서버로 (로컬 저장 · 저장소 CORS 가 막혔을 때)
    const f = new FormData();
    f.append('file', file, name ?? (file instanceof File ? file.name : 'upload'));
    return call('POST', '/files', f);
  },
  captions: (id, v) => call('POST', `/stores/${id}/captions`, v),
  aiJob: (id) => call('GET', `/ai/jobs/${id}`),
  posts: (id) => call('GET', `/stores/${id}/posts`),
  createPost: (id, v) => call('POST', `/stores/${id}/posts`, v),
  deletePost: (id) => call('DELETE', `/posts/${id}`),
  retryPost: (id) => call('POST', `/posts/${id}/retry`),
  connections: (id) => call('GET', `/stores/${id}/connections`),
  connect: (id, ch, v) => call('POST', `/stores/${id}/connections/${ch}`, v),
  connection: (id) => call('GET', `/connections/${id}`),
  answerChallenge: (id, answer) => call('POST', `/connections/${id}/challenge`, { answer }),
  relogin: (id) => call('POST', `/connections/${id}/relogin`),
  disconnect: (id) => call('DELETE', `/connections/${id}`),
  oauthStart: async (ch, storeId) => ({ url: `/api/oauth/${ch}/start${qs({ storeId })}` }),
  subscription: () => call('GET', '/subscription'),
  payments: () => call('GET', '/payments'),
  changePlan: (plan, cycle) => call('POST', '/subscription', { plan, cycle }),
  cancel: () => call('POST', '/subscription/cancel'),
  resume: () => call('POST', '/subscription/resume'),
  syncBrandpay: () => call('POST', '/billing/brandpay/sync'),
  consents: () => call('GET', '/me/consents'),
  setConsent: (kind, agreed) => call('PUT', `/me/consents/${kind}`, { agreed }),
  logout: async () => {
    await fetch('/auth/logout', { method: 'POST' });
  },
  deleteAccount: async () => {
    await call('DELETE', '/me');
    await fetch('/auth/logout', { method: 'POST' });
  },
};


// 데모 사이트: 서버 없이 브라우저 메모리 데이터로 (lib/demo.ts). 새로고침하면 처음으로
export const api: Api = demoApi;
void serverApi;

/** 사람이 기다리는 AI 작업: 2초마다 확인, 55초까지 */
export async function waitJob<T>(first: AiJobState<T>, onTick?: (s: AiJobState<T>) => void, maxMs = 55_000): Promise<AiJobState<T>> {
  let s = first;
  const end = Date.now() + maxMs;
  while ((s.status === 'queued' || s.status === 'running') && Date.now() < end) {
    await new Promise((r) => setTimeout(r, 2000));
    s = await api.aiJob<T>(s.id);
    onTick?.(s);
  }
  return s;
}
