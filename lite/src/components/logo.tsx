import { BrandLogo } from '@lite/ui';

/** 더비서 로고 + "라이트" 이름표. size 는 로고 높이(px). */
export function Logo({ size = 24 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 text-ink">
      <BrandLogo height={size} />
      <span className="flex h-5 items-center rounded-[6px] bg-count px-2 text-xs font-medium text-count-ink">라이트</span>
    </span>
  );
}
