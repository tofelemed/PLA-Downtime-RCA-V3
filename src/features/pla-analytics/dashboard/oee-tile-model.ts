import type { KpiAggregateView } from '@/api/v2/types/reports';
import type { DigitSystem } from '@/lib/dates';
import { kpiText } from '../model/display';
import { OEE_AVAILABILITY_CAPTION } from './availability-captions';
import { unavailableReason } from './kpi-unavailable';
import type { KpiTileSpec } from './kpi-tile';

export const OPERATIONAL_LABEL = 'Operational OEE (ISO 22400)';
export const RECONCILED_LABEL = 'Reconciled PLA OEE';

export interface PolicyLabels {
  operational: string;
  reconciled: string;
}

export interface OeeTileDef {
  id: 'operational' | 'availability' | 'performance' | 'quality' | 'reconciled';
  /** the KPI metric of the OEE report this tile shows */
  metric: string;
  title: string;
  /** what the figure is (denominator, policy label): said in the card's help (page 39 ruling 18), not on the tile */
  meaning: (labels: PolicyLabels) => string;
}

export const OEE_TILES: readonly OeeTileDef[] = [
  { id: 'operational', metric: 'oee', title: 'Operational OEE', meaning: (l) => `${l.operational}: good output at the sustained rate (as time) ÷ scheduled time.` },
  { id: 'availability', metric: 'availability', title: 'Availability', meaning: () => OEE_AVAILABILITY_CAPTION },
  { id: 'performance', metric: 'performance', title: 'Performance', meaning: () => 'Output at the sustained rate ÷ run time, over the same periods.' },
  { id: 'quality', metric: 'quality', title: 'Quality', meaning: () => 'Good ÷ total output, over the same periods.' },
  { id: 'reconciled', metric: 'reconciled_oee', title: 'Reconciled PLA OEE', meaning: (l) => `${l.reconciled}: capacity-ledger good ÷ capacity.` },
];

/** The tile's spec: its title only; the meaning is in the card's help and a missing value's reason is its caption (page 39 W6). */
export function oeeTileSpec(def: OeeTileDef): KpiTileSpec {
  return { title: def.title };
}

/** The tile's value text in the plant's digits, or null when the server has no value. */
export function oeeTileValue(view: KpiAggregateView | undefined, digits?: DigitSystem): string | null {
  return unavailableReason(view) === null ? kpiText(view, digits) : null;
}
