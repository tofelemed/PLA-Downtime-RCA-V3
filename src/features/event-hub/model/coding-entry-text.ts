import type { EventCodingView } from '@/api/v2/types/events';
import { labelOf, OEE_COMPONENT_LABELS, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';

/** A coding entry without a reason code reads the one coding word of page 29, never a bare dash (UI review 30.15). */
const NOT_CODED_TEXT = 'Not coded';

type CodingFacts = Pick<EventCodingView, 'reasonCodeId' | 'scheduleClass' | 'oeeComponent' | 'isOverride'>;

/** "Unplanned / Availability": a part the entry does not carry is left out; null when it carries neither. */
function classText({ scheduleClass, oeeComponent }: CodingFacts): string | null {
  const parts = [scheduleClass ? labelOf(SCHEDULE_CLASS_LABELS, scheduleClass) : null, oeeComponent ? labelOf(OEE_COMPONENT_LABELS, oeeComponent) : null];
  const present = parts.filter((part): part is string => part !== null);
  return present.length > 0 ? present.join(' / ') : null;
}

/**
 * The facts of one coding history line between "Coding N" and "by …" (UI review 30.15): the reason or "Not coded", the
 * class and OEE component when the entry has them, and "classification set manually" on an override. No empty part.
 */
export function codingEntryParts(entry: CodingFacts, reasonName: (id: string) => string): string[] {
  const reason = entry.reasonCodeId ? reasonName(entry.reasonCodeId) : NOT_CODED_TEXT;
  return [reason, classText(entry), entry.isOverride ? 'classification set manually' : null].filter((part): part is string => part !== null);
}
