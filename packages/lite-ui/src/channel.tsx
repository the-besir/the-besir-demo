import { CHANNELS, type ChannelKey } from '@lite/shared';
import { cn } from './primitives';

/** 채널 표시: 브랜드 색 바탕 + 한 글자. 이름은 옆 글자 또는 aria-label 로 (색만으로 구분하지 않는다) */
const GLYPH: Record<ChannelKey, string> = { naver: 'N', ig: 'IG', th: '@', bm: '배', cpe: 'C', ygy: 'Y', ddg: '땡', pos: 'P' };

export function ChannelIcon({ channel, size = 20, className }: { channel: ChannelKey; size?: number; className?: string }) {
  const c = CHANNELS[channel];
  const bg = channel === 'ig' ? 'linear-gradient(135deg,#feda75 0%,#fa7e1e 25%,#d62976 55%,#962fbf 80%,#4f5bd5 100%)' : c.color;
  return (
    <span
      aria-label={c.label}
      title={c.label}
      className={cn('inline-flex shrink-0 items-center justify-center rounded-[30%] font-extrabold text-white', className)}
      style={{ width: size, height: size, background: bg, fontSize: size * (GLYPH[channel].length > 1 ? 0.38 : 0.52), letterSpacing: '-0.04em' }}
    >
      {GLYPH[channel]}
    </span>
  );
}

export function ChannelTag({ channel, className }: { channel: ChannelKey; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold text-ink-2', className)}>
      <ChannelIcon channel={channel} size={16} />
      {CHANNELS[channel].short}
    </span>
  );
}
