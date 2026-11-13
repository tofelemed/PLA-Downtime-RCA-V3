import type { ProductionEventView } from '@/api/v2/types/events';
import { labelOf, PHYSICAL_TYPE_LABELS } from '@/features/ux-kit/labels';

/** "Downtime · HDPE Extruder 1": how the edit page names the event (L16). */
export function eventPageTitle(event: Pick<ProductionEventView, 'unitId' | 'classification'>, unitName: (id: string) => string): string {
  return `${labelOf(PHYSICAL_TYPE_LABELS, event.classification.physicalType)} · ${unitName(event.unitId)}`;
}
