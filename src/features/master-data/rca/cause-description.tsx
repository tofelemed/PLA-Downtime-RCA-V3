import { cn } from '@/lib/utils';
import type { RcaCauseView } from '../api/master-data-types';

/**
 * A cause's description, read-only under its name for every reader (UI review 54.3, owner D28), in the look of the
 * logic tree's `NodeDetail`; nothing when the cause has none.
 */
export function CauseDescription({ cause, className }: { cause: RcaCauseView; className?: string }) {
  if (!cause.description) return null;
  return (
    <span className={cn('block text-xs text-muted-foreground', className)} data-testid="cause-description">
      {cause.description}
    </span>
  );
}
