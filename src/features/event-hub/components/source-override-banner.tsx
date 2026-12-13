import type { ProductionEventView } from '@/api/v2/types/events';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { sourceNameOf } from '../model/source-ownership';

/**
 * E-5: an event delivered by a source shows the source as a neutral badge beside the edit page's title ("Unit state",
 * "OT", "PI"); nothing for a manual event or a new one. Each section's Override unlocks the fields the source owns.
 */
export function SourceBadge({ event }: { event: ProductionEventView | null }) {
  if (!event || event.sourceKind === 'manual') return null;
  const named = event.source?.trim() ? sourceNameOf(event) : 'Connected source';
  return (
    <StatusBadge tone="neutral" data-testid="form-source-badge">
      {named}
    </StatusBadge>
  );
}
