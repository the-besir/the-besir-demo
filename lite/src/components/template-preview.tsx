'use client';

/**
 * 게시글 템플릿 미리보기. 사진은 사진 + 틀 + 글자를 한 캔버스에, 영상은 재생되는 영상 위에 틀 + 글자 캔버스를 겹친다.
 * 실제로 올릴 때도 같은 그리기(renderTemplate)를 쓴다.
 */
import { TEMPLATE_RATIOS, type PostTemplate } from '@lite/shared';
import { loadImage, renderTemplate } from '@lite/ui';
import { ImagePlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export interface LocalMedia {
  /** 기기 안 주소 (blob:) — 캔버스에 그릴 때 */
  local: string;
  kind: 'image' | 'video';
  /** 저장소에 올린 원본 주소 */
  url: string;
}

export function TemplatePreview({
  template,
  media,
  texts,
  storeName,
  className,
}: {
  template: PostTemplate | null;
  media: LocalMedia | null;
  texts: Record<string, string>;
  storeName: string;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [frame, setFrame] = useState<HTMLImageElement | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const ratio = template ? TEMPLATE_RATIOS[template.ratio] : { w: 4, h: 5 };

  // 틀은 바뀔 때만 받는다
  useEffect(() => {
    let off = false;
    setFrame(null);
    if (template?.frameUrl) loadImage(template.frameUrl).then((f) => !off && setFrame(f)).catch(() => undefined);
    return () => {
      off = true;
    };
  }, [template?.frameUrl]);

  useEffect(() => {
    let off = false;
    setImg(null);
    if (media?.kind === 'image') loadImage(media.local, false).then((i) => !off && setImg(i)).catch(() => undefined);
    return () => {
      off = true;
    };
  }, [media?.local, media?.kind]);

  useEffect(() => {
    if (!template || !canvas.current) return;
    void renderTemplate({
      template,
      media: media?.kind === 'image' ? img : null,
      frame,
      texts,
      storeName,
      scale: 0.5,
      canvas: canvas.current,
    });
  }, [template, media?.kind, img, frame, texts, storeName]);

  return (
    <div className={className} style={{ aspectRatio: `${ratio.w} / ${ratio.h}` }}>
      <div className="relative size-full overflow-hidden bg-muted">
        {!media ? (
          <div className="flex size-full items-center justify-center text-ink-3">
            <ImagePlus className="size-10" />
          </div>
        ) : media.kind === 'video' ? (
          <video src={media.local} className="absolute inset-0 size-full object-cover" autoPlay muted loop playsInline />
        ) : !template ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={media.local} alt="" className="absolute inset-0 size-full object-cover" />
        ) : null}
        {template && <canvas ref={canvas} className="absolute inset-0 size-full" />}
      </div>
    </div>
  );
}
