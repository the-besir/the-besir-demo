/** 요금제 그림 (상품 사진 자리) */
import type { PlanKey } from '@lite/shared';
import { cn } from '@lite/ui';
import { Crown, Lock } from 'lucide-react';

const ART: Record<PlanKey, { Icon: typeof Crown; bg: string; fg: string }> = {
  free: { Icon: Lock, bg: 'from-[#f1f1f4] to-[#e2e2e8]', fg: 'text-[#8a8a94]' },
  plus: { Icon: Crown, bg: 'from-[#fff4e0] to-[#ffe2ad]', fg: 'text-[#d97706]' },
};

export function PlanArt({ plan, className }: { plan: PlanKey; className?: string }) {
  const a = ART[plan];
  return (
    <div className={cn('flex items-center justify-center rounded-2xl bg-gradient-to-br', a.bg, className)} aria-hidden>
      <a.Icon className={cn('size-[42%]', a.fg)} strokeWidth={1.8} />
    </div>
  );
}
