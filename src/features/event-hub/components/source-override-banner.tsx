import type { ProductionEventView } from '@/api/v2/types/events';
import { sourceNameText } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';

/** Page 31 ruling 6: the source rule, stated once in the Details card head. */
export const SOURCE_RULE = 'Changes to source fields are recorded as overrides of the source value.';

const sourceOf = (event: ProductionEventView | null) => (event && event.sourceKind !== 'manual' ? (sourceNameText(event.source) ?? 'Connected source') : null);

/**
 * E-5 / page 31 ruling 6: an event delivered by a source shows the source as a neutral classification badge beside the
 * card title ("Unit state", "MQTT", "PI"); nothing for a manual event or a new one. The single fields the source owns
 * are marked on the form ("From <source>", "Already overridden · source <source>", "Override…").
 */
export function SourceBadge({ event }: { event: ProductionEventView | null }) {
  const source = sourceOf(event);
  if (!source) return null;
  return (
    <StatusBadge tone="neutral" data-testid="form-source-badge">
      {source}
    </StatusBadge>
  );
}

/** The head line under the title for a source event, or nothing. */
export function SourceLine({ event }: { event: ProductionEventView | null }) {
  return sourceOf(event) ? <span data-testid="form-source-line">{SOURCE_RULE}</span> : null;
}
