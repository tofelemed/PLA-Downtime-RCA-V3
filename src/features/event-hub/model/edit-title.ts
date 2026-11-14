import type { ProductionEventView } from '@/api/v2/types/events';
import { labelOf, PHYSICAL_TYPE_LABELS } from '@/features/ux-kit/labels';

/**
 * E-3: the edit page names what is edited — "HDPE Extruder 1 · Stop from 17 Oct 08:00" (the short plant form, the year
 * outside the current plant year, page 31 ruling 2; glossary: a downtime event is a Stop, other kinds keep their label).
 * The date's parts are joined with non-breaking spaces, so a phone never breaks the title inside it (fix round 31.7).
 */
export function editTitleOf(
  event: Pick<ProductionEventView, 'unitId' | 'startTime' | 'classification'>,
  unitName: (id: string) => string,
  dateTime: (iso: string) => string,
): string {
  const physicalType = event.classification.physicalType;
  const kind = physicalType === 'downtime' ? 'Stop' : labelOf(PHYSICAL_TYPE_LABELS, physicalType);
  return `${unitName(event.unitId)} · ${kind} from ${dateTime(event.startTime).replace(/ /g, '\u00a0')}`;
}
