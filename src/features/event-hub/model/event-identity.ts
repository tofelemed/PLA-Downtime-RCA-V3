import type { ProductionEventView } from '@/api/v2/types/events';
import { labelOf, PHYSICAL_TYPE_LABELS } from '@/features/ux-kit/labels';
import { isProductionLoss } from './production-loss';

/** The names and short plant forms the identity needs. */
export interface IdentityFormat {
  unitName: (id: string) => string;
  /** the asset's name; '' when unknown */
  assetName: (id: string) => string;
  shortDateTime: (iso: string | null | undefined) => string;
  shortSpan: (start: string, end: string) => string;
  shortDay: (value: string | null | undefined) => string;
}

export interface EventIdentity {
  /** the band's read-only field: "Stop · 17 Oct 08:00–09:00", "Production loss · 30 Oct", "Stop · since 12 Nov 06:50" */
  field: string;
  /** unit, then the asset or "No asset recorded" */
  facts: readonly [string, string];
  open: boolean;
  /** the browser tab: "Stop · 17 Oct 08:00" */
  title: string;
}

type IdentityEvent = Pick<ProductionEventView, 'unitId' | 'assetId' | 'startTime' | 'endTime' | 'isOpen' | 'classification'>;

/** The kind in glossary words: "Stop" for a downtime event, else its label ("Production loss", "Slowdown"). */
export function kindWord(physicalType: string): string {
  return physicalType === 'downtime' ? 'Stop' : labelOf(PHYSICAL_TYPE_LABELS, physicalType);
}

function whenOf(event: IdentityEvent, format: IdentityFormat): string {
  if (isProductionLoss(event)) return format.shortDay(event.startTime);
  if (event.isOpen || !event.endTime) return `since ${format.shortDateTime(event.startTime)}`;
  return format.shortSpan(event.startTime, event.endTime);
}

/** Page 30 ruling 2: the event stated once — its kind and short plant time, then where it happened. */
export function eventIdentity(event: IdentityEvent, format: IdentityFormat): EventIdentity {
  const kind = kindWord(event.classification.physicalType);
  const asset = event.assetId ? format.assetName(event.assetId) : '';
  return {
    field: `${kind} · ${whenOf(event, format)}`,
    facts: [format.unitName(event.unitId), asset || 'No asset recorded'],
    open: event.isOpen,
    title: `${kind} · ${isProductionLoss(event) ? format.shortDay(event.startTime) : format.shortDateTime(event.startTime)}`,
  };
}
