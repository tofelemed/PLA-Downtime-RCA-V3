import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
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
