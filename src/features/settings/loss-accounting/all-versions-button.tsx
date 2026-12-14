import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

/** "All versions" after the Version value: opens the history dialog (owner 14 Dec 2026: no toggle row in the card). */
export function AllVersionsButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={cn(LINK_CLASS, 'ms-3 text-sm font-medium')} onClick={onClick} data-testid="loss-versions-toggle">
      All versions
    </button>
  );
}
