import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { readingsNoteText, type ReadingsBasis } from '../model/readings-note';

/**
 * The label of OEE on units that declare their losses (owner decision 2026-12-08): their OEE is from the meter
 * readings, their losses stay declared. Nothing when the report has no declared unit.
 */
export function ReadingsNote({ report }: { report: ReadingsBasis | undefined }) {
  const env = useEventHubEnv();
  const text = readingsNoteText(report, env.unitName);
  if (!text) return null;
  return (
    <p className="text-sm text-muted-foreground" data-testid="oee-readings-label">
      {text}
    </p>
  );
}

/** The same label as the card's "!" after its title (owner P01 D4); nothing when the report has no declared unit. */
export function ReadingsGlyph({ report }: { report: ReadingsBasis | undefined }) {
  const env = useEventHubEnv();
  const text = readingsNoteText(report, env.unitName);
  return text ? <WarnGlyph text={text} testId="oee-readings-label" /> : null;
}

const capitalised = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/**
 * The OEE basis as a badge in the card head (owner 13 Dec 2026, round 3; pla-sme invariants 1 and 14): "From declared
 * production" stays on screen beside the figures, the declared units named in its hover. Nothing without a declared unit.
 */
export function ReadingsBadge({ report }: { report: ReadingsBasis | undefined }) {
  const env = useEventHubEnv();
  const text = readingsNoteText(report, env.unitName);
  if (!text || !report?.readingsLabel) return null;
  return (
    <StatusBadge tone="info" title={text} data-testid="oee-readings-label">
      {capitalised(report.readingsLabel)}
    </StatusBadge>
  );
}
