import { LiteLogo } from '@lite/ui';

/** 더비서 Lite 로고. size 는 심볼 높이(px). */
export function Logo({ size = 24 }: { size?: number }) {
  return <LiteLogo height={size} className="shrink-0 text-ink" />;
}
