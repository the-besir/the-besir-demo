import { BrandLogo } from '@lite/ui';

/** 더비서 로고 + "라이트". size 는 로고 높이(px). */
export function Logo({ size = 26 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 text-ink">
      <BrandLogo height={size} />
      <span className="rounded-md bg-brand-soft px-1.5 py-0.5 text-[11px] font-bold text-brand-ink">라이트</span>
    </span>
  );
}
