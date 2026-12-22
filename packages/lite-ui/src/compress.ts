/**
 * 올리기 전에 사진 줄이기 (저장소 · 전송 비용). app · admin 의 api.upload 가 모든 사진에 쓴다.
 * - 긴 변 2048px 까지 줄이고 JPEG 82% 로 다시 저장 (인스타 피드 최대 가로 1440 보다 넉넉하게)
 * - PNG 는 투명(틀 · 오버레이)일 수 있어 PNG 그대로, 클 때만 줄인다
 * - GIF · 영상 · 읽지 못하는 사진(크롬의 HEIC 등)은 그대로. 영상은 서버가 올린 뒤 압축한다
 * - 다시 저장한 것이 원본보다 크면 원본
 */
export const IMAGE_MAX_SIDE = 2048;
export const IMAGE_QUALITY = 0.82;

export async function compressImage(file: Blob): Promise<Blob> {
  const type = file.type;
  if (!type.startsWith('image/') || type === 'image/gif' || type === 'image/svg+xml') return file;
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return file;
  }
  try {
    const scale = Math.min(1, IMAGE_MAX_SIDE / Math.max(bmp.width, bmp.height));
    const png = type === 'image/png';
    // PNG 이면서 줄일 필요가 없으면 그대로 (다시 저장해도 거의 안 줄어든다)
    if (png && scale === 1) return file;
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return file;
    if (!png) {
      // JPEG 는 투명이 없어 흰 바탕
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, w, h);
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, png ? 'image/png' : 'image/jpeg', png ? undefined : IMAGE_QUALITY));
    if (!out) return file;
    // 줄이지 않았는데 커졌으면 원본 (이미 잘 압축된 JPEG). HEIC · WebP 는 JPEG 로 바꾸는 게 맞으니 그대로 둔다
    if (scale === 1 && type === 'image/jpeg' && out.size >= file.size) return file;
    return out;
  } finally {
    bmp.close();
  }
}

/** 파일 이름 확장자를 바뀐 형식에 맞춘다 */
export function compressedName(name: string, blob: Blob) {
  const ext = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/png' ? 'png' : null;
  return ext ? name.replace(/\.[^.]+$/, '') + `.${ext}` : name;
}
