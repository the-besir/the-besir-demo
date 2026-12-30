'use client';

/**
 * 엘케이빌더 데모 서버 (진짜 서버 없음). 화면이 부르는 /api/* 를 브라우저 안에서 답한다.
 *
 * - 보여 줄 값: public/demo/data.json — 샘플 현장으로 화면을 한 번씩 열어 떠 둔 답. 이름 · 전화번호 · 금액은 모두 지어낸 값
 * - 고친 값: 이 브라우저(localStorage)에만 겹쳐 둔다. [로그인]을 다시 누르면 처음으로 돌아간다
 * - 문자 · 외부 연결 · AI 는 보내는 척만 한다
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type J = any;
type Dict = Record<string, J>;

export const BP = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
/** 주소 앞에 /lk 를 붙인다 (Link 가 아닌 곳에서 쓴다) */
export const bp = (path: string) => (path.startsWith('/') && !path.startsWith(`${BP}/`) ? BP + path : path);

/** 데모 안의 오늘. 샘플 현장이 이 날짜에 맞춰져 있어 시계를 여기에 맞춘다 */
export const DEMO_DAY = '2026-12-25';
const STORE = 'lk-demo-v1';
const DAY = 86_400_000;

/* ───────── 시계 ───────── */

const Real = globalThis.Date;
function fixClock() {
  const w = globalThis as J;
  if (w.__lkClock) return;
  w.__lkClock = true;
  const zero = Real.parse(`${DEMO_DAY}T00:00:00+09:00`);
  const now = () => zero + ((Real.now() + 9 * 3600_000) % DAY);
  class DemoDate extends Real {
    constructor(...a: J[]) {
      if (a.length) super(...(a as [J]));
      else super(now());
    }
    static now() {
      return now();
    }
  }
  w.Date = DemoDate;
}
if (typeof window !== 'undefined') fixClock();

/* ───────── 저장소 ───────── */

interface Add {
  to: string;
  key?: string;
  item: Dict;
}
interface State {
  in: boolean;
  n: number;
  patch: Record<string, Dict>;
  del: Record<string, 1>;
  add: Add[];
  set: Record<string, Dict>;
}
const empty = (): State => ({ in: false, n: 0, patch: {}, del: {}, add: [], set: {} });

const read = (): State => {
  try {
    const s = localStorage.getItem(STORE);
    if (s) return { ...empty(), ...JSON.parse(s) };
  } catch {}
  return empty();
};
let S: State = empty();
const save = () => {
  try {
    localStorage.setItem(STORE, JSON.stringify(S));
  } catch {
    // 저장 공간이 없으면 이 화면에서만 남는다
  }
};

let DATA: Dict = {};
let BLANK: Dict = {};
let loading: Promise<void> | null = null;
const load = () =>
  (loading ??= realFetch(`${BP}/demo/data.json`)
    .then((r) => r.text())
    .then((t) => {
      const j = JSON.parse(t.replaceAll('__PORTAL__', location.origin + BP));
      DATA = j.data;
      BLANK = j.blank;
      index();
    })
    .catch((e) => {
      loading = null;
      throw e;
    }));

const PATHS = new Map<string, { q: URLSearchParams; v: J }[]>();
function index() {
  PATHS.clear();
  for (const k in DATA) {
    const [p, q = ''] = k.split('?');
    const l = PATHS.get(p) ?? [];
    l.push({ q: new URLSearchParams(q), v: DATA[k] });
    PATHS.set(p, l);
  }
}

const clone = <T,>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const isObj = (v: J): v is Dict => !!v && typeof v === 'object' && !Array.isArray(v);
const nowIso = () => new Date().toISOString();
const today = () => DEMO_DAY;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;
const isId = (v: string) => UUID.test(v) || v.startsWith('new-');
const me = () => DATA['auth/me'].user as Dict;

/* ───────── 빈 견본 ───────── */

const DATEISH = /^\d{4}-\d{2}-\d{2}/;
/** 같은 목록의 다른 줄을 보고 빈 줄을 만든다. 어느 줄에서든 비어 있던 칸은 비워 둔다 */
function blankFrom(list: J[]): J {
  const has = list.filter((x) => x !== undefined);
  const nn = has.filter((x) => x !== null);
  if (!nn.length || nn.length < has.length) return null;
  const v = nn[0];
  if (Array.isArray(v)) return [];
  if (typeof v === 'number') return 0;
  if (typeof v === 'boolean') return nn.every((x) => x === true);
  if (typeof v === 'string') {
    if (DATEISH.test(v)) return v.length > 10 ? nowIso() : today();
    if (/^[A-Z][A-Z_]+$/.test(v)) return ['RECEIVED', 'REQUESTED', 'NEW', 'DRAFT', 'OPEN', 'WAIT', 'PENDING', 'TODO', 'CANDIDATE'].find((s) => nn.includes(s)) ?? v;
    return '';
  }
  const o: Dict = {};
  for (const k of new Set(nn.flatMap((x) => Object.keys(x)))) o[k] = blankFrom(nn.map((x) => x[k] ?? null));
  return o;
}
/** 숫자 · 목록만 비운다 (떠 두지 않은 달 · 기간) */
function hollow(v: J): J {
  if (Array.isArray(v)) return [];
  if (typeof v === 'number') return 0;
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, hollow(x)]));
  return v;
}

/* ───────── 사람 · 업체 · 현장 이름 채우기 ───────── */

const nameOf = {
  user: (id: string) => (DATA.users as Dict[]).find((x) => x.id === id)?.name as string | undefined,
  vendor: (id: string) => {
    const v = [...(over('vendors/options', DATA['vendors/options']) as Dict[])].find((x) => x.id === id);
    return v?.name as string | undefined;
  },
  project: (id: string) => projects().find((x) => x.id === id) as Dict | undefined,
};
const projects = () => over('projx', DATA.projx).rows as Dict[];

/** vendorId 를 바꾸면 vendor 이름도, managerIds 를 바꾸면 managers 도 같이 바뀐다 */
function enrich(o: Dict, body: Dict) {
  const pick = (cur: J, id: string, name: string | undefined, more: Dict = {}) => (typeof cur === 'string' || cur === null || cur === undefined ? (name ?? null) : { ...cur, ...more, id, name });
  if ('vendorId' in body) {
    const id = body.vendorId;
    if ('vendor' in o) o.vendor = id ? (o.__vendorObj ? { id, name: nameOf.vendor(id) } : pick(o.vendor, id, nameOf.vendor(id))) : null;
    if ('payee' in o) o.payee = id ? nameOf.vendor(id) : (o.payeeName ?? '');
  } else if ('payeeName' in body && 'payee' in o) o.payee = body.payeeName ?? '';
  if (Array.isArray(body.vendorIds)) {
    if ('vendorId' in o) o.vendorId = body.vendorIds[0] ?? null;
    if ('vendor' in o) o.vendor = body.vendorIds.map(nameOf.vendor).filter(Boolean).join(', ') || null;
  }
  if ('projectId' in body) {
    const p = body.projectId ? nameOf.project(body.projectId) : null;
    if ('project' in o) o.project = p ? (o.__projectObj ? { id: p.id, name: p.name, status: p.status, colorKey: p.colorKey } : pick(o.project, p.id, p.name, { status: p.status, colorKey: p.colorKey })) : null;
    if ('projectName' in o) o.projectName = p?.name ?? null;
    if ('company' in o && typeof o.company === 'boolean') o.company = !p;
  }
  if ('managerId' in body && 'manager' in o) o.manager = body.managerId ? { id: body.managerId, name: nameOf.user(body.managerId) } : null;
  for (const [ids, to] of [['managerIds', 'managers'], ['assigneeIds', 'assignees']] as const)
    if (Array.isArray(body[ids]) && to in o) o[to] = body[ids].map((id: string) => ({ id, name: nameOf.user(id) ?? '' }));
  if (Array.isArray(body.fileIds) || Array.isArray(body.files) || Array.isArray(body.photos)) {
    const ids = ((body.fileIds ?? body.files ?? body.photos) as J[]).map((x) => (typeof x === 'string' ? x : x?.fileId)).filter(Boolean);
    if (ids.length) {
      const list = ids.map(fileView);
      if ('files' in o) o.files = list;
      if ('photos' in o) o.photos = list;
    }
  }
  if (typeof body.done === 'boolean') {
    if ('doneAt' in o) o.doneAt = body.done ? nowIso() : null;
    if ('doneByName' in o) o.doneByName = body.done ? me().name : null;
  }
  if (body.status === 'PAID' && 'paid' in o && typeof o.paid === 'boolean') Object.assign(o, { paid: true, paidAt: o.paidAt ?? today() });
  if (typeof body.paid === 'boolean' && 'status' in o) Object.assign(o, { status: body.paid ? 'PAID' : 'RECEIVED', paidAt: body.paid ? today() : null });
  if ('amount' in body && 'signed' in o) Object.assign(o, { signed: o.refund ? -body.amount : body.amount, net: body.amount - (o.tax ?? 0) });
  if ('updatedAt' in o) o.updatedAt = nowIso();
  delete o.__vendorObj;
  delete o.__projectObj;
  return o;
}

/* ───────── 겹쳐 보기 ───────── */

const norm = (p: string) => p.replace(/\/+$/, '');
/** 떠 둔 답에 고친 값 · 더한 줄 · 지운 줄을 겹친다 */
function over(path: string, value: J): J {
  const v = clone(value);
  const walk = (x: J): J => {
    if (Array.isArray(x)) return x.filter((y) => !(isObj(y) && typeof y.id === 'string' && S.del[y.id]) && !(isObj(y) && typeof y.projectId === 'string' && S.del[y.projectId])).map(walk);
    if (!isObj(x)) return x;
    for (const k in x) x[k] = walk(x[k]);
    const p = typeof x.id === 'string' ? S.patch[x.id] : undefined;
    if (p) {
      const hit: Dict = {};
      for (const k in p) if (k in x && !k.startsWith('__')) hit[k] = shape(x[k], p[k]);
      Object.assign(x, hit);
      const body = Object.fromEntries(Object.entries(p).filter(([k]) => !(k in x) || k in hit));
      enrich(x, body);
    }
    return x;
  };
  const out = walk(v);
  for (const a of S.add) {
    if (a.to !== path || S.del[a.item.id]) continue;
    const item = walk(clone(a.item));
    if (Array.isArray(out)) out.unshift(item);
    else if (isObj(out)) {
      const k = a.key ?? arrayKey(out, path, item);
      if (k && Array.isArray(out[k])) out[k].unshift(item);
    }
  }
  const s = S.set[path];
  return s && isObj(out) ? merge(out, s) : s && Array.isArray(out) && Array.isArray(s.__list) ? s.__list : out;
}
const shape = (cur: J, next: J) => (isObj(cur) && isObj(next) ? merge(cur, next) : clone(next));
const merge = (a: Dict, b: Dict): Dict => {
  const o = { ...a };
  for (const k in b) o[k] = isObj(a[k]) && isObj(b[k]) ? merge(a[k], b[k]) : clone(b[k]);
  return o;
};
/** 답이 여러 묶음일 때 새 줄이 들어갈 묶음: 주소 끝 이름과 같거나, 칸이 가장 많이 겹치는 목록 */
function arrayKey(o: Dict, path: string, item: Dict): string | undefined {
  const last = path.split('/').pop()!;
  if (Array.isArray(o[last])) return last;
  const keys = Object.keys(o).filter((k) => Array.isArray(o[k]) && (o[k].length === 0 || isObj(o[k][0])));
  const score = (k: string) => (o[k][0] ? Object.keys(o[k][0]).filter((x) => x in item).length : 0);
  return keys.sort((a, b) => score(b) - score(a))[0];
}

/* ───────── 읽기 ───────── */

class Miss extends Error {}
const TIME = new Set(['month', 'from', 'to', 'year', 'q', 'date', 'week']);

function base(path: string, q: URLSearchParams): J {
  const l = PATHS.get(path);
  if (!l) return undefined;
  const want = [...q.entries()];
  const exact = l.find((x) => [...x.q.keys()].length === want.length && want.every(([k, v]) => x.q.get(k) === v));
  if (exact) return exact.v;
  const score = (x: { q: URLSearchParams }) => want.reduce((a, [k, v]) => a + (x.q.get(k) === v ? 2 : x.q.has(k) ? -1 : 0), 0) - [...x.q.keys()].filter((k) => !q.has(k)).length;
  const best = [...l].sort((a, b) => score(b) - score(a))[0];
  let v = best.v;
  // 떠 두지 않은 달 · 해: 모양만 두고 비운다
  const off = want.filter(([k, x]) => TIME.has(k) && k !== 'q' && best.q.has(k) && best.q.get(k) !== x);
  if (off.some(([k]) => k === 'month' || k === 'year')) {
    v = hollow(v);
    if (isObj(v)) for (const [k, x] of off) if (k in v) v[k] = k === 'year' ? Number(x) : x;
  }
  return v;
}

function filterBy(v: J, q: URLSearchParams): J {
  const tests: ((x: Dict) => boolean)[] = [];
  for (const [k, val] of q) {
    if (k.endsWith('Id') && val) tests.push((x) => !(k in x) || x[k] === val);
    if (k === 'q' && val.trim()) tests.push((x) => JSON.stringify(x).toLowerCase().includes(val.trim().toLowerCase()));
  }
  if (!tests.length) return v;
  const f = (a: J[]) => a.filter((x) => !isObj(x) || tests.every((t) => t(x)));
  if (Array.isArray(v)) return f(v);
  if (isObj(v)) for (const k in v) if (Array.isArray(v[k]) && k !== 'projects' && k !== 'folders') v[k] = f(v[k]);
  return v;
}

/** 새로 만든 것의 자세한 화면: 같은 종류의 빈 견본에 적은 값을 얹는다 */
function made(path: string): J {
  const id = path.split('/').find((x) => x.startsWith('new-'));
  if (!id) return undefined;
  const item = S.add.find((a) => a.item.id === id)?.item;
  if (!item) return undefined;
  if (id.startsWith('new-p')) {
    const key = path.replace(id, '{NEW}');
    const hit = BLANK[key];
    if (hit === undefined) return undefined;
    const v = JSON.parse(JSON.stringify(hit).replaceAll('{NEW}', id));
    const put = (x: J): J => {
      if (Array.isArray(x)) return x.map(put);
      if (isObj(x)) {
        for (const k in x) x[k] = put(x[k]);
        if (x.id === id) for (const k in item) if (k in x) x[k] = clone(item[k]);
        if ('projectName' in x) x.projectName = item.name;
      }
      return x;
    };
    return put(v);
  }
  const parts = path.split('/');
  const at = parts.indexOf(id);
  const like = [...PATHS.keys()].filter((p) => {
    const b = p.split('/');
    return b.length === parts.length && b.every((x, i) => (i === at ? UUID.test(x) : x === parts[i]));
  });
  if (!like.length) return at === parts.length - 1 ? clone(item) : undefined;
  const v = blankFrom(like.map((p) => PATHS.get(p)![0].v));
  return at === parts.length - 1 ? { ...v, ...clone(item) } : v;
}

function get(path: string, q = new URLSearchParams()): J {
  for (const [re, fn] of READ) {
    const m = path.match(re);
    if (m) {
      const r = fn(q, ...m.slice(1));
      if (r !== undefined) return r;
    }
  }
  let v = base(path, q);
  if (v === undefined) v = made(path);
  if (v === undefined) throw new Miss('데모에 없는 자료예요.');
  if (Number(q.get('offset')) > 0 && isObj(v)) {
    v = clone(v);
    for (const k in v) if (Array.isArray(v[k])) v[k] = [];
    return v;
  }
  const last = path.split('/').pop()!;
  if (S.del[last]) throw new Miss('지운 자료예요.');
  return filterBy(over(path, v), q);
}

const between = (a: string, b: string, q: URLSearchParams) => (!q.get('from') || b.slice(0, 10) >= q.get('from')!) && (!q.get('to') || a.slice(0, 10) <= q.get('to')!);
const uniq = (l: Dict[], key = (x: Dict) => x.id) => [...new Map(l.map((x) => [key(x), x])).values()];
const rounds = (path: string, k?: string): Dict[] => (PATHS.get(path) ?? []).flatMap((x) => (k ? x.v[k] : x.v) as Dict[]);
const KINDS = ['자재', '인건', '외주', '경비'];

const roomList = () => uniq((PATHS.get('chat/rooms') ?? []).flatMap((x) => x.v.rooms as Dict[])).filter((r) => !S.del[r.id]);
function roomRow(r: Dict): Dict {
  const p = S.patch[r.id] ?? {};
  const msgs = messages(r.id).filter((m) => !m.deleted);
  const last = msgs[msgs.length - 1];
  return { ...r, ...Object.fromEntries(Object.entries(p).filter(([k]) => k in r)), ...(last && { last: { by: last.name, text: last.text || '사진 · 파일' }, lastMessageAt: last.createdAt, count: msgs.length }), ...(S.patch[r.id]?.seen && { unread: 0, mentionCount: 0 }) };
}
const allRooms = () => [...S.add.filter((a) => a.to === 'chat/rooms').map((a) => a.item), ...roomList()].map(roomRow);
function messages(id: string): Dict[] {
  const b = PATHS.get(`chat/rooms/${id}/messages`)?.[0].v.messages ?? [];
  const mine = S.add.filter((a) => a.to === `chat/rooms/${id}/messages`).map((a) => a.item);
  return [...clone(b), ...clone(mine)].map((m: Dict) => ({ ...m, ...(S.patch[m.id] ?? {}) }));
}
function room(id: string): Dict {
  const row = allRooms().find((r) => r.id === id);
  const any = [...PATHS.keys()].find((p) => /^chat\/rooms\/[^/]+\/messages$/.test(p))!;
  const own = PATHS.get(`chat/rooms/${id}/messages`)?.[0].v.room;
  const tpl = own ?? { ...PATHS.get(any)![0].v.room, projectId: null, archived: false, trashed: false, gone: false, readOnly: false, canWrite: true, canSend: true, memberCount: 1, pinned: false, muted: false };
  const r = { ...tpl };
  if (row) for (const k in r) if (k in row) r[k] = row[k];
  return { ...r, id, readOnly: r.archived ? true : tpl.readOnly && !!own?.archived === !!r.archived, canSend: !r.archived, memberCount: S.patch[id]?.memberCount ?? tpl.memberCount };
}

const SECTION: Record<string, string[]> = { sched: ['tasks'], photos: ['photos', 'siteLogs'], finish: ['finishes'], pay: ['pay'], as: ['as'] };
const EXTRA: Record<string, string> = { dates: 'dates', news: 'news', design: 'designs', talk: 'talk', quote: 'quotes', contact: 'contacts' };

/* ───────── 인스타 · 스레드 · 마케팅 설정 (샘플. 진짜로 올리거나 답글을 달지 않는다) ───────── */

const HOUR = 3600_000;
const ago = (h: number) => new Date(Date.now() - h * HOUR).toISOString();
const dayAt = (d: number, h: number) => new Date(Date.parse(`${DEMO_DAY}T00:00:00+09:00`) + d * DAY + h * HOUR).toISOString();
const pic = (n: string) => bp(`/demo/sns-${n}.svg`);
const SNS_NAME = 'lkbuilder_sample';
const snsPics = (...n: string[]) => n.map((x) => ({ id: `m-${x}`, fileId: `f-${x}`, photoId: null, kind: 'image', url: pic(x) }));
const targets = (ch: string[], status: string, at: string | null) => ch.map((channel) => ({ channel, status, url: null, error: null, doneAt: at }));
const TAGS0 = ['인테리어', '아파트리모델링', '주방인테리어'];
const post0 = (id: string, status: string, channels: string[], media: J[], caption: string, at: string | null): Dict => ({
  id, project: null, memo: '', caption, hashtags: TAGS0, channels, status, media,
  scheduledAt: status === 'scheduled' ? at : null, publishedAt: status === 'done' ? at : null, createdAt: ago(30),
  targets: targets(channels, status === 'done' ? 'done' : 'pending', status === 'done' ? at : null),
});
const comment0 = (id: string, channel: string, author: string, body: string, draft: string, h: number): Dict => ({
  id, channel, author, body, writtenAt: ago(h), draft, autoAt: null,
  post: { id: 'new-sns3', caption: '34평 아파트 거실과 주방', thumb: pic('living'), url: null },
  reply: { status: 'none', body: null, at: null, error: null },
});
const snsPosts = (): Dict[] => (S.set['demo:posts'] as J) ?? [
  post0('new-sns1', 'scheduled', ['ig', 'story', 'th'], snsPics('kitchen', 'living'), '34평 아파트, 주방과 거실을 하나로 이었어요.\n\n조리대를 창가로 돌렸더니 아침 빛이 식탁까지 들어와요. 수납은 천장까지 올려서 물건이 밖으로 나오지 않게 했어요.', dayAt(3, 11.5)),
  post0('new-sns2', 'draft', ['ig'], snsPics('bath'), '욕실은 물길부터 다시 잡았어요.\n방수를 두 번 하고 하루를 더 말렸어요.', null),
  post0('new-sns3', 'done', ['ig', 'th'], snsPics('living'), '거실 조명을 낮춰 저녁이 편한 집으로 바꿨어요.', ago(26)),
];
const snsComments = (): Dict[] => (S.set['demo:comments'] as J) ?? [
  comment0('new-snsc1', 'ig', 'sample.home', '주방 상판 색 너무 예뻐요! 저희 집도 이렇게 하고 싶네요', '정성껏 봐 주셔서 감사합니다. 따뜻한 톤이라 오래 봐도 질리지 않으실 거예요.', 1),
  comment0('new-snsc2', 'ig', 'sample_mom', '34평인데 비슷하게 하면 공사 기간은 얼마나 걸리나요?', '문의 주셔서 감사합니다. 34평 전체 공사는 보통 5~6주 정도 걸려요.', 3),
  comment0('new-snsc3', 'th', 'sample.w', '조명 배치가 정말 좋네요', '좋게 봐 주셔서 감사합니다!', 5),
];
const snsReply = (): Dict => S.set['demo:reply'] ?? {
  channels: { ig: ago(48) }, commentTarget: 'all', tone: '믿음직하고 따뜻하게, 과장 없이', samples: [], signature: '', bannedWords: [],
};
const snsTags = (): string[] => (S.set['demo:tags'] as J) ?? TAGS0;
const snsReady = { ig: SNS_NAME, th: SNS_NAME };
const snsOne = (id: string) => {
  const p = snsPosts().find((x) => x.id === id);
  if (!p) throw new Miss('지운 게시물이에요.');
  return p;
};
/** 화면이 보낸 값으로 게시물을 만든다. 바로 올리기는 올린 척만 한다 */
function snsSave(b: Dict, old?: Dict): Dict {
  const channels = b.channels ?? old?.channels ?? [];
  const status = b.draft ? 'draft' : b.scheduledAt ? 'scheduled' : 'done';
  const at = status === 'done' ? nowIso() : null;
  const had = snsPosts().flatMap((p) => p.media as Dict[]);
  const media = b.media
    ? (b.media as Dict[]).map((m) => had.find((x) => x.fileId === m.fileId) ?? { id: newId('m'), fileId: m.fileId ?? null, photoId: m.photoId ?? null, kind: UPLOADS.get(m.fileId)?.mime?.startsWith('video/') ? 'video' : 'image', url: UPLOADS.get(m.fileId)?.url ?? null })
    : (old?.media ?? []);
  const p = { ...(old ?? { id: newId('sns'), project: null, createdAt: nowIso() }), memo: b.memo ?? old?.memo ?? '', caption: b.caption ?? old?.caption ?? '', hashtags: b.hashtags ?? old?.hashtags ?? [], channels, media, status, scheduledAt: b.scheduledAt ?? null, publishedAt: at, targets: targets(channels, at ? 'done' : 'pending', at) };
  const l = snsPosts();
  S.set['demo:posts'] = old ? l.map((x) => (x.id === old.id ? p : x)) : [p, ...l];
  return p;
}
const LITLY = ['time', 'phone', 'name', 'address', 'area', 'budget', 'timing', 'message'];
function connView(): Dict {
  const meta = { configured: true, via: 'oauth', username: SNS_NAME, connectedAt: ago(240), expiresAt: dayAt(50, 9), error: null };
  const acc = (kind: string, label: string, use: string, at: string): Dict => ({ kind, label, use, at, status: 'not_set', username: null, note: null, message: null, checkedAt: null });
  return {
    ...clone(DATA.conn), meta: { ig: meta, th: meta }, collector: true, agentSeenAt: ago(0.1),
    accounts: [acc('ohou', '오늘의집', '시공 사례 · 상담 신청 · 리뷰', 'macmini'), acc('litly', '리틀리', '문의 (구글 시트를 읽어 옴)', 'server')],
    litly: { keyReady: true, envKey: '', serviceEmail: 'sample@example.test', url: null, title: null, tab: null, rows: null, head: [], fields: LITLY.map((key) => ({ key, auto: null, now: null, fixed: false })) },
  };
}
const SNS_READ: [RegExp, Reader][] = [
  [/^conn$/, () => connView()],
  [/^sns$/, () => ({ ready: snsReady, posts: snsPosts() })],
  [/^sns\/tags$/, () => snsTags()],
  [/^sns\/projects$/, () => []],
  [/^sns\/comments$/, (q) => {
    const all = snsComments();
    const todo = all.filter((c) => c.reply.status === 'none' || c.reply.status === 'failed');
    const by = q.get('status') === 'todo' ? todo : q.get('status') === 'done' ? all.filter((c) => !todo.includes(c)) : all;
    const n = (ch: string) => todo.filter((c) => c.channel === ch).length;
    const timing = { collectMin: 60, replyAfterMin: 10, checkEveryMin: 10, commentLateHours: 3 };
    const st = snsReply();
    return { ready: snsReady, counts: { todo: todo.length, ig: n('ig'), th: n('th') }, settings: { ...st, autoReply: Object.keys(st.channels).length > 0, timing }, items: by.filter((c) => !q.get('channel') || c.channel === q.get('channel')) };
  }],
];
const SNS_WRITE: [RegExp, (b: Dict, method: string, ...m: string[]) => J][] = [
  [/^sns\/tags$/, (b) => (S.set['demo:tags'] = (b.tags ?? []).slice(0, 5))],
  [/^sns\/captions$/, () => [
    { title: '달라진 점', caption: '매일 쓰는 자리부터 다시 짰어요.\n\n동선은 짧게, 수납은 넉넉하게. 문을 열면 달라진 게 바로 보여요.', hashtags: TAGS0 },
    { title: '자재 이야기', caption: '손이 자주 닿는 곳은 관리가 쉬운 자재로 골랐어요.\n\n오래 써도 처음 같은 마감을 가장 먼저 생각했어요.', hashtags: TAGS0 },
    { title: '짧게', caption: '빛이 잘 드는 집으로 바꿨어요.\n상담은 프로필 링크로 남겨 주세요.', hashtags: TAGS0 },
  ]],
  [/^sns\/comments\/sync$/, () => ({ fresh: 0, errors: [], accounts: 2 })],
  [/^sns\/comments\/settings$/, (b) => {
    const cur = clone(snsReply());
    for (const k of ['tone', 'commentTarget', 'samples', 'signature', 'bannedWords']) if (b[k] !== undefined) cur[k] = b[k];
    if (b.channel) {
      if (b.on) cur.channels[b.channel] = nowIso();
      else delete cur.channels[b.channel];
    }
    return (S.set['demo:reply'] = cur);
  }],
  [/^sns\/comments\/([^/]+)\/(reply|draft|skip|unskip)$/, (b, _m, id, what) => {
    const l = clone(snsComments());
    const c = l.find((x: Dict) => x.id === id);
    if (!c) throw new Miss('지운 댓글이에요.');
    if (what === 'reply') c.reply = { status: 'posted', body: b.body, at: nowIso(), error: null };
    if (what === 'skip') c.reply = { status: 'skipped', body: null, at: nowIso(), error: null };
    if (what === 'unskip') c.reply = { status: 'none', body: null, at: null, error: null };
    S.set['demo:comments'] = l;
    return c;
  }],
  [/^sns$/, (b) => snsSave(b)],
  [/^sns\/([^/]+)\/retry$/, (_b, _m, id) => snsOne(id)],
  [/^sns\/([^/]+)$/, (b, method, id) => {
    const old = snsOne(id);
    if (method !== 'DELETE') return snsSave(b, old);
    S.set['demo:posts'] = snsPosts().filter((x) => x.id !== id);
    return { ok: true };
  }],
];

type Reader = (q: URLSearchParams, ...m: string[]) => J;
const READ: [RegExp, Reader][] = [
  ...SNS_READ,
  // 팀 초대장 (초대 링크는 모두 /login/join/demo-invite 하나로 열린다)
  [/^team\/invites\/open\/(.+)$/, () => {
    const i = (get('team/overview').invites as Dict[]).find((x) => x.state === 'PENDING');
    return i && { name: i.name, jobRole: i.jobRole, state: 'PENDING', expiresAt: i.expiresAt };
  }],
  [/^auth\/me$/, () => DATA['auth/me']],
  [/^spend\/list$/, (q) => {
    const all = over('spend/list', PATHS.get('spend/list')![0].v).rows as Dict[];
    const done = (r: Dict) => ['COMPLETED', 'AFTER_SERVICE'].includes(r.project?.status);
    const g = (k: string) => q.get(k) || '';
    let rows = all.filter(
      (r) =>
        (!g('projectId') || r.projectId === g('projectId')) &&
        (g('scope') !== 'office' || !r.projectId) &&
        (g('scope') !== 'active' || (r.projectId && !done(r))) &&
        (g('scope') !== 'done' || done(r)) &&
        between(r.date, r.date, q) &&
        (g('pay') !== 'wait' || r.status !== 'PAID') &&
        (g('pay') !== 'done' || r.status === 'PAID') &&
        (!g('kind') || (g('kind') === '기타' ? !KINDS.includes(r.kind) : r.kind === g('kind'))) &&
        (!g('method') || r.method === g('method') || r.cardAlias === g('method')) &&
        (!g('vendorId') || r.vendorId === g('vendorId')) &&
        (!g('payee') || (!r.vendorId && r.payeeName === g('payee'))) &&
        (!q.has('trade') || r.trade === q.get('trade')) &&
        (g('only') !== 'issue' || r.receiptIssue) &&
        (g('only') !== 'order' || ['REQUESTED', 'ORDERED'].includes(r.status)) &&
        (g('only') !== 'auto' || r.auto),
    );
    const s = g('q').trim().toLowerCase();
    if (s) rows = rows.filter((r) => [r.trade, r.payee, r.item, r.memo, r.project?.name ?? '사무실', r.cardAlias, r.method, ...(r.lines ?? []).map((l: Dict) => l.name)].some((x) => x?.toLowerCase().includes(s)));
    const dir = g('sort') === 'old' ? 1 : -1;
    rows.sort((a, b) => dir * (a.date.localeCompare(b.date) || String(a.createdAt).localeCompare(String(b.createdAt))));
    const sum = (l: Dict[]) => l.reduce((a, r) => a + (r.signed ?? r.amount ?? 0), 0);
    const miss = (r: Dict) => r.method === '계좌이체' && (r.vatType ?? '포함') === '포함' && !r.invoiceOn;
    const inv = get('spend/boot').opts.invoice;
    const missing = inv ? rows.filter(miss).length : 0;
    if (g('only') === 'invoice') rows = rows.filter(miss);
    const wait = rows.filter((r) => r.status !== 'PAID');
    const offset = Number(g('offset')) || 0;
    const limit = Number(g('limit')) || 50;
    return {
      rows: rows.slice(offset, offset + limit),
      total: rows.length, offset, limit, sum: sum(rows),
      byKind: { ...Object.fromEntries(KINDS.map((k) => [k, sum(rows.filter((r) => r.kind === k))])), 기타: sum(rows.filter((r) => !KINDS.includes(r.kind))) },
      waitSum: sum(wait), waitCount: wait.length,
      autoCount: rows.filter((r) => r.auto).length, invoiceMissing: missing,
      issueCount: rows.filter((r) => r.receiptIssue).length,
      orderCount: rows.filter((r) => ['REQUESTED', 'ORDERED'].includes(r.status)).length,
    };
  }],
  [/^board\/overview$/, (q) => {
    const d = over('board/overview', PATHS.get('board/overview')![0].v);
    const st = (q.get('states') || '').split(',').filter(Boolean);
    d.projects = d.projects.filter((p: Dict) => !st.length || st.includes(p.state));
    const on = new Set(d.projects.map((p: Dict) => p.id));
    d.tasks = d.tasks.filter((t: Dict) => on.has(t.projectId) && between(t.startDate, t.endDate, q));
    d.pays = d.pays.filter((t: Dict) => on.has(t.projectId) && between(t.date, t.date, q));
    d.office = d.office.filter((t: Dict) => between(t.date, t.endDate ?? t.date, q));
    return { ...d, from: q.get('from') ?? d.from, to: q.get('to') ?? d.to };
  }],
  [/^office\/calendar$/, (q) => {
    const v = { events: uniq(rounds('office/calendar', 'events'), (x) => x.key ?? x.id + x.date), pays: uniq(rounds('office/calendar', 'pays')), todos: uniq(rounds('office/calendar', 'todos')) };
    const d = over('office/calendar', v);
    d.events = d.events.filter((e: Dict) => between(e.date, e.endDate ?? e.date, q));
    d.pays = d.pays.filter((e: Dict) => between(e.dueDate, e.dueDate, q));
    d.todos = d.todos.filter((e: Dict) => between(e.dueDate ?? e.startDate ?? '9', e.dueDate ?? e.startDate ?? '9', q));
    return d;
  }],
  [/^spend\/due$/, (q) => over('spend/due', uniq(rounds('spend/due'))).filter((x: Dict) => between(x.due ?? x.date ?? '9', x.due ?? x.date ?? '9', q))],
  [/^chat\/rooms$/, (q) => {
    const b = base('chat/rooms', q);
    const all = allRooms();
    const mode = q.get('scope') || 'active';
    const rows = all.filter((r) => (mode === 'archived' ? r.archived : mode === 'trash' ? r.trashed : !r.archived && !r.trashed)).sort((x, y) => Number(y.pinned) - Number(x.pinned) || String(y.lastMessageAt ?? '').localeCompare(String(x.lastMessageAt ?? '')));
    return { ...b, rooms: rows, hasMore: false };
  }],
  [/^chat\/summary$/, () => {
    const r = allRooms().filter((x) => !x.archived);
    return { ...DATA['chat/summary'], unread: r.reduce((a, x) => a + (x.unread ?? 0), 0), roomCount: r.length };
  }],
  [/^chat\/rooms\/([^/]+)$/, (_q, id) => ({ room: room(id) })],
  [/^chat\/rooms\/([^/]+)\/messages$/, (q, id) => {
    const all = messages(id);
    const b = PATHS.get(`chat/rooms/${id}/messages`)?.[0].v;
    if (q.get('seen') && !S.patch[id]?.seen) {
      S.patch[id] = { ...S.patch[id], seen: true };
      save();
    }
    const at = all.findIndex((m) => m.id === q.get('after'));
    const list = q.get('before') ? [] : q.get('after') ? all.slice(at + 1) : all;
    const since = q.get('since');
    const changed = since ? all.filter((m) => S.patch[m.id]?.at > since) : [];
    return { room: room(id), messages: at < 0 && q.get('after') ? [] : list, changed, readers: b?.readers ?? [], hasBefore: false, hasAfter: false, prevRead: b?.prevRead ?? null, now: nowIso() };
  }],
  [/^chat\/rooms\/([^/]+)\/search$/, (q, id) => ({ results: hits(id, q.get('q') ?? '', q.get('tab') ?? ''), hasMore: false })],
  [/^chat\/search$/, (q) => ({ results: allRooms().flatMap((r) => hits(r.id, q.get('q') ?? '').map((m) => ({ ...m, roomId: r.id, room: r.name, roomName: r.name }))) })],
  [/^chat\/rooms\/([^/]+)\/export$/, (_q, id) => {
    const l = messages(id).filter((m) => !m.deleted);
    return { filename: `${room(id).name} 대화.txt`, text: l.map((m) => `${String(m.createdAt).slice(0, 16).replace('T', ' ')} ${m.name}: ${m.text}`).join('\n'), count: l.length };
  }],
  [/^chat\/rooms\/([^/]+)\/(candidates|photos)$/, (_q, id, k) => (PATHS.has(`chat/rooms/${id}/${k}`) ? undefined : k === 'photos' ? { photos: [], hasMore: false, nextBefore: null } : { candidates: (DATA['chat/members'].members as Dict[]).map((m) => ({ ...m, joined: m.id === me().id, canView: true, me: m.id === me().id })) })],
  [/^chat\/projects\/startable$/, () => ({ projects: projects().filter((p) => !allRooms().some((r) => r.projectId === p.id)).map((p) => ({ projectId: p.id, name: p.name, status: p.status, colorKey: p.colorKey })) })],
  [/^chat\/files\/([^/]+)\/url$/, (_q, id) => {
    const f = UPLOADS.get(id) ?? [...PATHS.entries()].flatMap(([p, l]) => (p.startsWith('chat/rooms/') && p.endsWith('/messages') ? (l[0].v.messages as Dict[]).flatMap((m) => m.files ?? []) : [])).find((x: Dict) => x.id === id);
    return f ? { url: f.url, name: f.name, image: !!f.image } : { url: null, name: '', image: false };
  }],
  // 손님 화면
  [/^share\/(home|peek)-(.+)$/, (_q, kind, id) => {
    const p = nameOf.project(id);
    if (!p || (kind === 'home' && !get(`projects/${id}/share`).on)) throw new Miss('링크를 열 수 없어요.');
    const tpl = DATA[`share/${id}`] ?? { ...hollow(DATA[Object.keys(DATA).find((k) => k.startsWith('share/'))!]), project: DATA[Object.keys(DATA).find((k) => k.startsWith('share/'))!].project };
    const d = over(`share/${id}`, tpl) as Dict;
    if (!DATA[`share/${id}`]) d.project = { ...hollow(d.project), name: p.name, address: p.address ?? '', status: p.status, startDate: p.startDate, endDate: p.endDate };
    const on = (get(`projects/${id}/share`).sections ?? []) as string[];
    d.sections = on;
    d.peek = kind === 'peek';
    for (const k in SECTION) if (!on.includes(k)) for (const x of SECTION[k]) d[x] = null;
    if (d.extra) for (const k in EXTRA) if (!on.includes(k)) d.extra[EXTRA[k]] = null;
    return d;
  }],
  [/^estimate-view\/est-(.+)$/, (_q, id) => {
    if (!get(`estimates/${id}/link`).on || !DATA[`eview/${id}`]) throw new Miss('링크를 열 수 없어요.');
    return DATA[`eview/${id}`];
  }],
  [/^projx\/trash$/, () => S.add.filter((a) => a.to === 'projx/trash').map((a) => a.item)],
  [/^site-qr\/(.+)$/, (_q, id) => ({ label: nameOf.project(id)?.name ?? '샘플 현장', date: today() })],
];
const hits = (id: string, q: string, tab = '') => {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return messages(id)
    .filter((m) => !m.deleted && (tab === 'file' || tab === 'files' ? (m.files ?? []).some((f: Dict) => f.name.toLowerCase().includes(s)) : String(m.text).toLowerCase().includes(s)))
    .reverse();
};

/* ───────── 올린 파일 (이 화면에서만) ───────── */

const UPLOADS = new Map<string, Dict>();
const fileView = (id: string) => {
  const f = UPLOADS.get(id);
  const url = f?.url ?? `${BP}/logo.png`;
  return { id, fileId: id, name: f?.name ?? '파일', mime: f?.mime ?? 'image/jpeg', size: f?.size ?? 0, width: f?.width, height: f?.height, image: f?.image ?? true, url, thumb: url, createdAt: nowIso(), caption: null, byName: me().name };
};

/* ───────── 쓰기 ───────── */

const newId = (k: string) => {
  S.n++;
  const cap: Record<string, number> = { p: 6, e: 6, d: 4, s: 12 };
  if (!cap[k]) return `new-${k}${S.n}`;
  const used = S.add.filter((a) => String(a.item.id).startsWith(`new-${k}`)).map((a) => Number(String(a.item.id).slice(5)));
  const n = Array.from({ length: cap[k] }, (_, i) => i + 1).find((i) => !used.includes(i));
  if (n) return `new-${k}${n}`;
  if (k === 's') return `new-x${S.n}`;
  throw new Refuse('데모에서는 여기까지만 만들 수 있어요. 다시 로그인하면 처음으로 돌아가요.');
};
class Refuse extends Error {}

/** 새 줄이 함께 나타날 다른 화면 */
const LINKS: [RegExp, (item: Dict, ...m: string[]) => [string, string?][]][] = [
  [/^(?:spend|expenses)$/, () => [['spend/list', 'rows'], ['expenses']]],
  [/^(?:board\/)?projects\/([^/]+)\/tasks$/, (_i, p) => [[`projects/${p}/tasks`], [`board/projects/${p}`, 'tasks'], ['board/overview', 'tasks']]],
  [/^board\/checklist$/, (i) => [['board/checklist', 'items'], [`board/projects/${i.projectId}`, 'items']]],
  [/^board\/checklist\/templates$/, () => [['board/checklist/templates']]],
  [/^office\/events$/, () => [['office/calendar', 'events'], ['board/overview', 'office']]],
  [/^office\/todos$/, (i) => [['office/todos', i.projectId ? 'checks' : 'todos'], ['office/calendar', 'todos']]],
  [/^office\/memos$/, (i) => [['office/memos', 'memos'], ...(i.homePinned ? ([['home/memos']] as [string][]) : [])]],
  [/^(?:projx|projects)\/([^/]+)\/site\/logs$/, (_i, p) => [[`projx/${p}/site`, 'logs'], [`projects/${p}/site`, 'logs'], ['office/logs', 'logs']]],
  [/^leads\/([^/]+)\/logs$/, (_i, l) => [[`leads/${l}`, 'logs']]],
  [/^projx\/([^/]+)\/consult\/logs$/, (_i, p) => [[`projx/${p}/consult`, 'logs']]],
  [/^deal\/([^/]+)\/orders$/, (_i, p) => [[`deal/${p}/orders`, 'rounds']]],
  [/^deal\/([^/]+)\/quotes$/, (_i, p) => [[`deal/${p}/quotes`, 'quotes'], ['estimates']]],
  [/^deal\/([^/]+)\/finish(?:\/items)?$/, (_i, p) => [[`projects/${p}/finishes`]]],
  [/^team\/vendors$/, () => [['team/vendors', 'vendors'], ['vendors'], ['vendors/options'], ['spend/boot', 'vendors'], ['board/meta', 'vendors']]],
  [/^team\/(invites|teams|job-roles)$/, (_i, k) => [['team/overview', { invites: 'invites', teams: 'teams', 'job-roles': 'jobRoles' }[k]]]],
  [/^projects\/([^/]+)\/changes$/, (_i, p) => [[`projects/${p}/changes`, 'orders']]],
  [/^projects\/([^/]+)\/payments$/, (_i, p) => [[`projects/${p}/billing`, 'payments'], [`projx/${p}/money`, 'paid']]],
  [/^projects\/([^/]+)\/milestones$/, (_i, p) => [[`projects/${p}/billing`, 'milestones']]],
  [/^projects\/([^/]+)\/(docs|punch|finishes|weeks)$/, (_i, p, k) => [[`projects/${p}/${k}`, k === 'punch' ? 'items' : k === 'docs' ? 'docs' : undefined]]],
  [/^projects\/([^/]+)\/share\/comments$/, (_i, p) => [[`projects/${p}/share/comments`]]],
  [/^projx\/([^/]+)\/drive$/, (_i, p) => [[`projx/${p}/drive`, 'docs'], ['office/drive', 'docs']]],
];

/** 새 줄의 빈 견본: 그 목록에 있는 줄들, 없으면 같은 종류의 다른 화면 */
function sample(path: string, key?: string): Dict {
  const lists = (p: string) => (PATHS.get(p) ?? []).flatMap((x) => (Array.isArray(x.v) ? x.v : ((key ? x.v[key] : x.v[arrayKey(x.v, p, {}) ?? '']) ?? []))) as Dict[];
  let l = lists(path);
  if (!l.length) {
    const like = path.split('/').map((x) => (isId(x) ? null : x));
    for (const p of PATHS.keys()) {
      const b = p.split('/');
      if (b.length === like.length && like.every((x, i) => x === null || x === b[i])) l = l.concat(lists(p));
    }
  }
  l = l.filter(isObj);
  if (!l.length) return {};
  const o = blankFrom(l) as Dict;
  if (l.some((x) => isObj(x.vendor))) o.__vendorObj = 1;
  if (l.some((x) => isObj(x.project))) o.__projectObj = 1;
  return o;
}

function build(path: string, key: string | undefined, id: string, body: Dict): Dict {
  const o = sample(path, key);
  const base: Dict = { ...o, ...Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined)), id };
  const stamp: Dict = { createdAt: nowIso(), updatedAt: nowIso(), by: me().id, byName: me().name, requestedBy: me().id, requestedByName: me().name, canEdit: true, active: true };
  for (const k in stamp) if (k in o) base[k] = stamp[k];
  if ('sort' in o) base.sort = 999;
  return enrich(base, body);
}

function addTo(path: string, id: string, body: Dict): Dict {
  let to: [string, string?][] = [[path]];
  for (const [re, fn] of LINKS) {
    const m = path.match(re);
    if (m) {
      to = fn(body, ...m.slice(1));
      break;
    }
  }
  let first: Dict | null = null;
  for (const [p, k] of to) {
    const item = build(p, k, id, body);
    first ??= item;
    S.add.push({ to: p, key: k, item });
  }
  return first!;
}

const patch = (id: string, body: Dict) => {
  S.patch[id] = { ...S.patch[id], ...clone(body) };
};
/** 주소 앞부분 중 읽을 수 있는 가장 긴 것: 저장한 뒤 화면이 다시 그릴 값 */
function around(path: string): J {
  const parts = path.split('/');
  for (let n = parts.length; n > 0; n--) {
    const p = parts.slice(0, n).join('/');
    if (!PATHS.has(p) && !p.includes('new-')) continue;
    try {
      return get(p);
    } catch {}
  }
  return null;
}
const answer = (path: string, item: Dict | null) => {
  const g = around(path);
  const extra = { ok: true, added: 1, created: 1, skipped: 0, removed: 1 };
  if (Array.isArray(g)) return RETURNS_LIST.test(path) ? g : { ...extra, ...item };
  return { ...extra, ...item, ...(isObj(g) ? g : {}), ...(item && !(isObj(g) && g.id && path.endsWith(g.id)) ? { id: item.id } : {}) };
};
const RETURNS_LIST = /finishes(\/|$)|share\/comments|templates\/set|consult\/logs$/;

/** 이름만 다른 저장 자리: 값 하나를 다른 답의 한 칸에 넣는다 */
const SLOT: Record<string, [string, string]> = {
  'board/trades': ['board/meta', 'trades'],
  'board/colors': ['board/meta', 'colors'],
  'board/copy': ['board/meta', 'copy'],
  'board/notice': ['board/meta', 'notice'],
  'spend/opts': ['spend/boot', 'opts'],
  'spend/cards': ['spend/boot', 'cards'],
  'spend/trades': ['spend/boot', 'customTrades'],
  'team/approval': ['team/overview', 'approval'],
  'projx/config/labels': ['projx/config', 'labels'],
  'projx/config/copy': ['projx/config', 'copy'],
  'projx/config/tabs': ['projx/config', 'tabs'],
  'deal/copy/order': ['deal/config', 'order'],
  'deal/copy/pay': ['deal/config', 'pay'],
};

type Writer = (b: Dict, method: string, ...m: string[]) => J;
const WRITE: [RegExp, Writer][] = [
  [/^team\/invites\/open\/.+\/accept$/, () => ({ ok: true })],
  [/^team\/invites\/([^/]+)\/resend$/, () => ({ token: 'demo-invite', example: true })],
  [/^team\/invites$/, (b) => ({
    ...addTo('team/invites', newId('v'), { ...b, state: 'PENDING', token: 'demo-invite', acceptedAt: null, sentAt: new Date().toISOString(), createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() }),
    token: 'demo-invite',
    example: true,
  })],
  [/^session\/login$|^local-demo$/, () => {
    S = { ...empty(), in: true };
    return { ok: true };
  }],
  [/^session\/logout$/, () => {
    S = empty();
    return { ok: true };
  }],
  // 파일
  [/^(?:chat\/files|files\/upload\/\w+|share\/[^/]+\/upload)$/, (b) => {
    const id = `new-f${Math.random().toString(36).slice(2, 10)}`;
    UPLOADS.set(id, { ...b, image: String(b.mime).startsWith('image/'), url: null });
    return { id, uploadUrl: `/api/demo-upload/${id}`, local: true };
  }],
  // 채팅
  [/^chat\/rooms\/by-project\/([^/]+)$/, (_b, _m, pid) => {
    const r = allRooms().find((x) => x.projectId === pid);
    if (r) return { room: room(r.id) };
    const p = nameOf.project(pid);
    return { room: newRoom({ kind: 'PROJECT', projectId: pid, name: p?.name ?? '현장', projectStatus: p?.status ?? null }) };
  }],
  [/^chat\/rooms$/, (b) => ({ room: newRoom({ kind: 'GENERAL', name: b.name }, (b.userIds?.length ?? 0) + 1) })],
  [/^chat\/rooms\/([^/]+)\/messages$/, (b, _m, id) => {
    const reply = b.replyToId ? messages(id).find((m) => m.id === b.replyToId) : null;
    const m = { id: newId('m'), roomId: id, userId: me().id, name: me().name, text: b.text ?? '', files: (b.fileIds ?? []).map(fileView), replyTo: reply ? { id: reply.id, name: reply.name, text: reply.text, deleted: false } : null, mentions: b.mentions ?? [], edited: false, deleted: false, redacted: false, purgePending: false, createdAt: nowIso() };
    S.add.push({ to: `chat/rooms/${id}/messages`, item: m });
    return { message: m };
  }],
  [/^chat\/messages\/([^/]+)(?:\/(redact))?$/, (b, m, id, redact) => {
    patch(id, { ...(m === 'PATCH' ? { text: b.text, edited: true } : { text: '', files: [], deleted: true, ...(redact && { redacted: true }) }), at: nowIso() });
    const list = [...allRooms()].flatMap((r) => messages(r.id));
    return { message: list.find((x) => x.id === id), filesLeft: 0 };
  }],
  [/^chat\/rooms\/([^/]+)(?:\/(prefs|archive|join|leave|participants))?$/, (b, _m, id, what) => {
    if (what === 'join') patch(id, { joined: true });
    else if (what === 'leave') patch(id, { joined: false });
    else if (what === 'participants') patch(id, { memberCount: Math.max(1, room(id).memberCount + (b.add?.length ?? 0) - (b.remove?.length ?? 0)) });
    else patch(id, b);
    return { room: room(id) };
  }],
  // 프로젝트
  [/^(?:projx|projx\/quick|spend\/project)$/, (b, m) => {
    if (m === 'PATCH') return { ok: true };
    const id = newId('p');
    const row = { ...JSON.parse(JSON.stringify(BLANK['row:projx']).replaceAll('{NEW}', id)), ...b, id };
    if (b.state) row.status = { QUOTING: 'QUOTING', PLANNED: 'CONTRACTED', IN_PROGRESS: 'IN_PROGRESS', COMPLETED: 'COMPLETED' }[b.state as string] ?? row.status;
    enrich(row, b);
    S.add.push({ to: 'projx', key: 'rows', item: row });
    const put = (to: string, tpl: string, key?: string) => {
      const t = BLANK[`row:${tpl}`];
      if (!t) return;
      const it = JSON.parse(JSON.stringify(t).replaceAll('{NEW}', id));
      for (const k in it) if (k in row && k !== 'id') it[k] = row[k];
      if (it.alias === null || typeof it.alias === 'string') it.alias = row.alias ?? String(row.name).slice(0, 4);
      S.add.push({ to, key, item: it });
    };
    put('projects', 'projects');
    put('spend/boot', 'spend/boot', 'projects');
    put('board/overview', 'board/overview', 'projects');
    put('office/base', 'office/base', 'projects');
    put('office/drive', 'office/drive', 'projects');
    put('billing/overview', 'billing/overview', 'projects');
    return row;
  }],
  [/^projx\/(?:trash|([^/]+)\/purge)$/, (_b, _m, id) => {
    S.add = S.add.filter((a) => a.to !== 'projx/trash' || (id && a.item.id !== id));
    return { ok: true };
  }],
  [/^projx\/([^/]+)\/restore$/, (_b, _m, id) => {
    delete S.del[id];
    S.add = S.add.filter((a) => !(a.to === 'projx/trash' && a.item.id === id));
    return { ok: true };
  }],
  [/^projx\/([^/]+)$/, (b, m, id) => {
    if (m === 'DELETE') {
      const row = nameOf.project(id);
      S.add.push({ to: 'projx/trash', item: { ...row, id, deletedAt: nowIso(), deletedBy: me().name, daysLeft: 30 } });
      // 휴지통 줄은 남기고 다른 화면에서만 뺀다
      S.del[id] = 1;
      return { ok: true };
    }
    patch(id, b);
    return get(`projx/${id}`);
  }],
  [/^leads\/([^/]+)\/convert$/, (b, _m, id) => {
    const l = get(`leads/${id}`) as Dict;
    patch(id, { status: 'CONTRACTED' });
    const w = WRITE.find(([re]) => re.test('projx'))!;
    return w[1]({ name: l.siteName ? `${l.siteName} ${l.name}` : l.name, customerName: l.name, customerPhone: l.phone, address: l.address, areaPyeong: l.areaPyeong, managerIds: l.managerId ? [l.managerId] : [], ...b, state: 'PLANNED' }, 'POST');
  }],
  // 지출
  [/^spend\/paid$/, (b) => {
    for (const id of b.ids) patch(id, { paid: b.paid });
    return (get('spend/list', new URLSearchParams('limit=5000')).rows as Dict[]).filter((r) => b.ids.includes(r.id));
  }],
  [/^payables\/pay$/, (b) => {
    for (const id of b.ids) patch(id, { paid: true, status: 'PAID', paidAt: b.paidAt });
    for (const id of b.ids) S.del[`pay:${id}`] = 1;
    return { ok: true, count: b.ids.length };
  }],
  [/^spend$/, (b) => {
    const id = newId('s');
    const row = addTo('spend', id, { status: 'RECEIVED', kind: '기타', ...b });
    return row;
  }],
  [/^spend\/([^/]+)\/invoice$/, (_b, _m, id) => {
    const r = (get('spend/list', new URLSearchParams('limit=5000')).rows as Dict[]).find((x) => x.id === id)!;
    patch(id, { invoiceOn: !r.invoiceOn });
    return { ...r, invoiceOn: !r.invoiceOn };
  }],
  [/^spend\/receipt\/read$/, () => {
    throw new Refuse('영수증 읽기는 데모에서 쓸 수 없어요. 금액을 직접 적어 주세요.');
  }],
  // 공정
  [/^projects\/([^/]+)\/tasks(?:\/(?!auto)([^/]+))?$/, (b, m, pid, id) => {
    if (m === 'DELETE') S.del[id] = 1;
    else if (id) patch(id, b);
    else addTo(`projects/${pid}/tasks`, newId('t'), { ...b, projectId: pid, endDate: b.endDate ?? b.startDate });
    return get(`projects/${pid}/tasks`);
  }],
  [/^board\/checklist\/reorder$/, (b) => get('board/checklist', new URLSearchParams({ projectId: b.projectId }))],
  [/^board\/checklist(?:\/(?!templates|sort|from-|to-)([^/]+))?$/, (b, m, id) => {
    if (m === 'DELETE') {
      S.del[id] = 1;
      return { ok: true };
    }
    if (!id) return addTo('board/checklist', newId('c'), b);
    patch(id, b);
    return (get('board/checklist').items as Dict[]).find((x) => x.id === id) ?? { id, ...b };
  }],
  // 할 일 · 일정
  [/^office\/(todos|checks)$/, (b) => ({ ...addTo('office/todos', newId('o'), b), kind: b.projectId ? 'check' : 'todo' })],
  // 고객 페이지 · 링크
  [/^projects\/([^/]+)\/share$/, (b, _m, id) => {
    const p = `projects/${id}/share`;
    const { saveOrder: _s, renew: _r, ...rest } = b;
    S.set[p] = { ...S.set[p], ...rest };
    const v = get(p);
    if (v.on && !v.token) S.set[p].token = `home-${id}`;
    if (!v.peek?.startsWith?.('peek-')) S.set[p].peek = `peek-${id}`;
    return get(p);
  }],
  [/^estimates\/([^/]+)\/link$/, (b, _m, id) => {
    const p = `estimates/${id}/link`;
    const on = b.on ?? true;
    S.set[p] = { ...S.set[p], on, url: on ? `${location.origin}${BP}/e/est-${id}` : null };
    patch(id, { linkOn: on });
    return get(p);
  }],
  [/^projx\/([^/]+)\/qr$/, (b, _m, id) => {
    const p = `projx/${id}/qr`;
    const on = b.on ?? get(p).on;
    S.set[p] = { ...S.set[p], ...b, on, label: b.label || get(p).label || nameOf.project(id)?.name, url: on ? `${location.origin}${BP}/w/${id}` : null };
    return get(p);
  }],
  [/^share\/(?:home|peek)-(.+?)\/(.+)$/, (b, _m, id, what) => {
    if (/^finishes\/[^/]+\/confirm$/.test(what)) patch(what.split('/')[1], { status: 'CONFIRMED', confirmedAt: nowIso() });
    if (what === 'as') {
      const list = get('as') as Dict[];
      const no = `AS-2612-${String(list.length + 1).padStart(3, '0')}`;
      const item = addTo('as', newId('a'), { ...b, no, projectId: id, source: 'CUSTOMER', status: 'RECEIVED' });
      S.add.push({ to: `share/${id}`, key: 'as', item });
      return { no };
    }
    if (what === 'punch') return { no: S.n++ + 1 };
    return { ok: true, status: 'DONE', url: null };
  }],
  [/^site-qr\/.+$/, () => ({ at: nowIso() })],
  [/^inquiry$/, (b) => {
    addTo('leads', newId('l'), { name: b.name, phone: b.phone, address: b.address ?? '', source: '홈페이지', status: 'NEW', areaPyeong: b.areaPyeong ?? null, desiredTiming: b.desiredTiming ?? null, memo: b.message ?? null, receivedAt: nowIso() });
    return { ok: true };
  }],
  // 알림
  [/^notifications\/read$/, (b) => {
    for (const n of get('notifications') as Dict[]) if (!b?.id || b.id === n.id) patch(n.id, { readAt: nowIso() });
    return { ok: true };
  }],
  [/^home\/notice\/([^/]+)\/dismiss$/, () => {
    S.set['home/notice'] = { notice: null };
    return { notice: null };
  }],
  // 승인
  [/^approvals\/approve-many$/, (b) => {
    for (const id of b.ids) patch(id, { status: 'DONE', decidedAt: nowIso() });
    return { approved: b.ids.length, skipped: [] };
  }],
  [/^approvals\/([^/]+)\/(approve|reject)$/, (b, _m, id, what) => {
    patch(id, { status: what === 'approve' ? 'DONE' : 'REJECTED', decidedAt: nowIso(), reason: b?.reason ?? null });
    return { ok: true };
  }],
  // 문자: 보내는 척만 한다
  [/^messages$/, () => ({ ok: true, status: 'SENT', demo: true })],
  ...SNS_WRITE,
  // 진짜 바깥 서비스가 있어야 하는 것
  [/^(?:meta-oauth|auth\/meta|designs\/[^/]+\/render|designs\/land|designs\/from-plan|place\/collect|conn\/accounts|conn\/litly)(?:\/|$)/, () => {
    throw new Refuse('바깥 서비스와 이어지는 기능이라 데모에서는 쓸 수 없어요.');
  }],
  [/^(?:users\/[^/]+\/password|auth\/password|team\/members\/[^/]+\/password)$/, () => {
    throw new Refuse('데모에서는 비밀번호를 바꿀 수 없어요.');
  }],
];

function newRoom(d: Dict, memberCount = 1): Dict {
  const id = newId('r');
  const row = { ...blankFrom(roomList()), projectId: null, archived: false, trashed: false, gone: false, count: 0, lastMessageAt: nowIso(), last: null, joined: true, pinned: false, muted: false, unread: 0, mentionCount: 0, colorKey: null, projectStatus: null, ...d, id };
  S.add.push({ to: 'chat/rooms', item: row });
  patch(id, { memberCount });
  return room(id);
}

const PREFIX: Record<string, string> = { estimates: 'e', designs: 'd', spend: 's', expenses: 's' };

function write(method: string, path: string, body: Dict): J {
  for (const [re, fn] of WRITE) {
    const m = path.match(re);
    if (m) return fn(body, method, ...m.slice(1));
  }
  const parts = path.split('/');
  const last = parts[parts.length - 1];
  const slot = SLOT[path];
  if (slot) {
    const [p, k] = slot;
    const cur = get(p)[k];
    const v = Array.isArray(cur) ? (Object.values(body).find(Array.isArray) ?? cur) : isObj(cur) ? merge(cur, body) : Object.values(body)[0];
    const list = Array.isArray(v) ? v.map((x: J, i: number) => (isObj(x) && cur[i] && isObj(cur[i]) ? { ...(cur.find((c: Dict) => c.id && c.id === x.id) ?? {}), ...x, id: x.id ?? (cur[i].id ? newId('k') : undefined) } : x)) : v;
    S.set[p] = { ...S.set[p], [k]: list };
    return list;
  }
  if (method === 'DELETE') {
    if (isId(last)) S.del[last] = 1;
    return answer(parts.slice(0, -1).join('/'), null);
  }
  // 여러 개 한 번에 지우기
  if (/\/remove$/.test(path) && Array.isArray(body.ids)) {
    for (const id of body.ids) S.del[id] = 1;
    return { removed: body.ids.length, ok: true };
  }
  const id = [...parts].reverse().find(isId);
  if (id && last === id) {
    patch(id, body);
    return answer(path, { ...body, id });
  }
  // 설정처럼 통째로 저장하는 것
  if (method !== 'POST' && PATHS.has(path) && isObj(PATHS.get(path)![0].v)) {
    S.set[path] = merge(S.set[path] ?? {}, body);
    return get(path);
  }
  if (method === 'POST') {
    const verb: Record<string, Dict> = { done: { done: true, status: 'DONE', doneAt: nowIso() }, reopen: { done: false, status: 'OPEN', doneAt: null }, approve: { status: 'APPROVED' }, receive: { status: 'RECEIVED' }, withdraw: { status: 'WITHDRAWN' }, seen: {} };
    if (verb[last] && id) {
      patch(id, { ...body, ...verb[last] });
      return answer(path, { id });
    }
    const listy = PATHS.has(path) || LINKS.some(([re]) => re.test(path)) || (path.includes('new-p') && BLANK[path.replace(/new-p\d+/, '{NEW}')] !== undefined);
    if (listy) {
      const pid = parts[0] === 'projects' || parts[0] === 'projx' || parts[0] === 'deal' ? parts[1] : undefined;
      const item = addTo(path, newId(PREFIX[path] ?? 'i'), { ...(pid && isId(pid) ? { projectId: pid } : {}), ...body });
      return answer(path, item);
    }
  }
  if (id) patch(id, body);
  return answer(path, id ? { id } : null);
}

/* ───────── 가로채기 ───────── */

const realFetch: typeof fetch = typeof window === 'undefined' ? fetch : window.fetch.bind(window);
const json = (v: J, status = 200) => new Response(v === undefined ? '{}' : JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } });
const OPEN = /^(session\/|local-demo|share\/|estimate-view\/|team\/vendor-view\/|site-qr\/|inquiry$|inquiry\/form$|team\/invites\/open\/|demo-upload\/)/;

/** 답하지 못한 요청 기록 (개발자 도구에서 __lkMiss 로 본다) */
const miss = (line: string) => ((globalThis as J).__lkMiss ??= []).push(line);

async function serve(url: URL, init?: RequestInit): Promise<Response> {
  const path = decodeURIComponent(norm(url.pathname.slice(url.pathname.indexOf('/api/') + 5)));
  const method = (init?.method ?? 'GET').toUpperCase();
  await load();
  S = read();
  if (path.startsWith('demo-upload/')) {
    const f = UPLOADS.get(path.slice(12));
    const b = init?.body;
    const blob = b instanceof Blob ? b : b instanceof FormData ? ([...b.values()].find((x) => x instanceof Blob) as Blob) : null;
    if (f && blob) f.url = URL.createObjectURL(blob);
    return json({ ok: true });
  }
  if (!S.in && !OPEN.test(path)) return json({ message: '로그인이 필요해요.' }, 401);
  try {
    if (method === 'GET') return json(get(path, url.searchParams));
    let body: J = {};
    try {
      body = typeof init?.body === 'string' ? JSON.parse(init.body) : {};
    } catch {}
    const r = write(method, path, body);
    save();
    return json(r);
  } catch (e) {
    miss(`${method} ${path}${url.search} ${(e as Error).message}`);
    if (e instanceof Miss) return json({ message: e.message }, 404);
    if (e instanceof Refuse) return json({ message: e.message }, 400);
    console.error('[데모]', method, path, e);
    return json({ message: '데모에서는 아직 안 되는 기능이에요.' }, 400);
  }
}

export function installDemo() {
  const w = window as J;
  if (w.__lkDemo) return;
  w.__lkDemo = true;
  window.fetch = (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
    if (url.origin === location.origin && url.pathname.replace(BP, '').startsWith('/api/')) return serve(url, init);
    return realFetch(input, init);
  };
}
if (typeof window !== 'undefined') installDemo();
