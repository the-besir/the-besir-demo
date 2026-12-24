import { CHANNELS, type ChannelKey } from '@lite/shared';
import { IconBrandInstagram, IconBrandThreads } from '@tabler/icons-react';
import { cn } from './primitives';

/** 채널 표시: 각 서비스의 색 바탕 + 표시. 이름은 옆 글자 또는 aria-label 로 (색만으로 구분하지 않는다) */
const GLYPH: Record<Exclude<ChannelKey, 'naver' | 'ig' | 'th'>, string> = { bm: '배', cpe: 'C', ygy: 'Y', ddg: '땡', pos: 'P' };
const INSTAGRAM = 'linear-gradient(135deg,#feda75 0%,#fa7e1e 25%,#d62976 55%,#962fbf 80%,#4f5bd5 100%)';

export function ChannelIcon({ channel, size = 20, className }: { channel: ChannelKey; size?: number; className?: string }) {
  const c = CHANNELS[channel];
  const inner = Math.round(size * 0.68);
  return (
    <span
      role="img"
      aria-label={c.label}
      title={c.label}
      className={cn('inline-flex shrink-0 items-center justify-center text-white', size >= 40 ? 'rounded-xl' : size >= 24 ? 'rounded-lg' : 'rounded-[4px]', channel === 'th' && 'dark-ring', className)}
      style={{ width: size, height: size, background: channel === 'ig' ? INSTAGRAM : c.color }}
    >
      {channel === 'ig' ? (
        <IconBrandInstagram size={inner} aria-hidden />
      ) : channel === 'th' ? (
        <IconBrandThreads size={inner} aria-hidden />
      ) : channel === 'naver' ? (
        <svg width={inner} height={inner} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M5 5h5l4.6 6.8V5H19v14h-5l-4.6-6.8V19H5z" />
        </svg>
      ) : (
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
          <text x="20" y="26.5" textAnchor="middle" fontSize="18" fontWeight="600" fill="currentColor">
            {GLYPH[channel]}
          </text>
        </svg>
      )}
    </span>
  );
}

export function ChannelTag({ channel, className }: { channel: ChannelKey; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-label font-medium text-ink', className)}>
      <ChannelIcon channel={channel} size={20} />
      {CHANNELS[channel].short}
    </span>
  );
}
