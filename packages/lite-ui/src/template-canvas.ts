/**
 * 게시글 템플릿 그리기 (브라우저 캔버스). 사장님 앱의 게시글 만들기와 운영자 화면의 템플릿 미리보기가 같은 그림을 쓴다.
 * - 사진: 사진을 비율에 맞게 가운데 잘라 채우고 → 틀 PNG → 글자 순으로 그려 JPEG 로 올린다
 * - 영상: 틀 + 글자만 투명 PNG 로 그려 올리면 서버(ffmpeg)가 영상에 덮는다
 * 틀 그림은 /api/files/proxy 로 받는다 (다른 주소 그림을 그리면 캔버스를 꺼낼 수 없어서)
 */
import { TEMPLATE_RATIOS, type PostTemplate, type TemplateSlot } from '@lite/shared';

const FONT = "'Pretendard Variable', Pretendard, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";

/** 틀 · 사진 주소 → 그림 (저장소 주소면 같은 출처 프록시로) */
export function loadImage(src: string, proxy = true): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    // 데모에는 사진을 대신 받아 주는 서버가 없어 바로 받는다
    if (proxy && /^https?:\/\//.test(src)) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('그림을 불러오지 못했어요.'));
    img.src = src;
  });
}

/** 영상 파일의 한 장면 (미리보기 · 썸네일) */
export function videoFrame(src: string, at = 0.5): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.onloadeddata = () => {
      v.currentTime = Math.min(at, Math.max(0, (v.duration || 1) - 0.1));
    };
    v.onseeked = () => resolve(v);
    v.onerror = () => reject(new Error('영상을 불러오지 못했어요.'));
    v.src = src;
  });
}

export type MediaSource = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;

const sizeOf = (m: MediaSource) =>
  m instanceof HTMLVideoElement ? { w: m.videoWidth, h: m.videoHeight } : m instanceof HTMLImageElement ? { w: m.naturalWidth, h: m.naturalHeight } : { w: m.width, h: m.height };

/** 가운데 잘라 채우기 (object-fit: cover) */
export function drawCover(ctx: CanvasRenderingContext2D, m: MediaSource, W: number, H: number) {
  const { w, h } = sizeOf(m);
  if (!w || !h) return;
  const s = Math.max(W / w, H / h);
  const dw = w * s;
  const dh = h * s;
  ctx.drawImage(m, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

/** 글을 너비에 맞게 줄바꿈 (띄어쓰기에서 먼저, 한 낱말이 너무 길면 글자 단위). 4줄까지 */
export function wrapText(measure: (s: string) => number, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const tok of para.split(/(\s+)/)) {
      if (!tok) continue;
      if (measure(line + tok) <= maxW) {
        line += tok;
        continue;
      }
      if (line.trim()) out.push(line.trimEnd());
      line = '';
      const w = tok.trimStart();
      if (measure(w) <= maxW) {
        line = w;
        continue;
      }
      for (const ch of w) {
        if (line && measure(line + ch) > maxW) {
          out.push(line);
          line = '';
        }
        line += ch;
      }
    }
    if (line.trim()) out.push(line.trimEnd());
  }
  return out.slice(0, 4);
}

/** 글자 자리 하나. 위치 · 크기는 캔버스 비율 */
export function drawSlot(ctx: CanvasRenderingContext2D, s: TemplateSlot, text: string, W: number, H: number) {
  const t = text.trim().slice(0, s.maxLength);
  if (!t) return;
  const px = Math.max(8, s.size * W);
  ctx.save();
  ctx.font = `${s.weight} ${px}px ${FONT}`;
  ctx.textBaseline = 'top';
  const boxW = s.w * W;
  const lines = wrapText((x) => ctx.measureText(x).width, t, boxW);
  const lh = px * 1.25;
  const x0 = s.x * W;
  const y0 = s.y * H;
  const ax = s.align === 'left' ? x0 : s.align === 'right' ? x0 + boxW : x0 + boxW / 2;
  ctx.textAlign = s.align;
  if (s.background) {
    const pad = px * 0.35;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const bx = s.align === 'left' ? x0 : s.align === 'right' ? x0 + boxW - widest : x0 + (boxW - widest) / 2;
    ctx.fillStyle = s.background;
    const r = px * 0.3;
    const bw = widest + pad * 2;
    const bh = lines.length * lh + pad * 1.4;
    ctx.beginPath();
    ctx.roundRect(bx - pad, y0 - pad * 0.7, bw, bh, r);
    ctx.fill();
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = px * 0.25;
    ctx.shadowOffsetY = px * 0.04;
  }
  ctx.fillStyle = s.color;
  lines.forEach((l, i) => ctx.fillText(l, ax, y0 + i * lh));
  ctx.restore();
}

/** 글자 자리에 들어갈 값: 사장님이 쓴 것 → storeName 이면 매장 이름 → 기본 글 */
export function slotText(s: TemplateSlot, texts: Record<string, string>, storeName: string) {
  const v = texts[s.key];
  if (v != null) return v;
  if (s.key === 'storeName') return storeName;
  return s.placeholder;
}

/**
 * 템플릿 그리기. media 가 없으면 틀 + 글자만 (투명 배경, 영상에 덮을 PNG).
 * scale 은 미리보기용으로 줄일 때 (1 = 1080 기준 실제 크기)
 */
export async function renderTemplate(o: {
  template: Pick<PostTemplate, 'ratio' | 'frameUrl' | 'slots'>;
  media?: MediaSource | null;
  texts?: Record<string, string>;
  storeName?: string;
  frame?: HTMLImageElement | null;
  scale?: number;
  canvas?: HTMLCanvasElement;
}): Promise<HTMLCanvasElement> {
  const { w, h } = TEMPLATE_RATIOS[o.template.ratio];
  const k = o.scale ?? 1;
  const W = Math.round(w * k);
  const H = Math.round(h * k);
  const c = o.canvas ?? document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, W, H);
  if (o.media) drawCover(ctx, o.media, W, H);
  const frame = o.frame !== undefined ? o.frame : o.template.frameUrl ? await loadImage(o.template.frameUrl).catch(() => null) : null;
  if (frame) ctx.drawImage(frame, 0, 0, W, H);
  // 글꼴이 늦게 오면 기본 글꼴로 그려지므로 기다린다
  await document.fonts?.ready;
  for (const s of o.template.slots) drawSlot(ctx, s, slotText(s, o.texts ?? {}, o.storeName ?? ''), W, H);
  return c;
}

export function canvasBlob(c: HTMLCanvasElement, type: 'image/jpeg' | 'image/png', quality = 0.9): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('그림을 만들지 못했어요.'))), type, quality));
}
