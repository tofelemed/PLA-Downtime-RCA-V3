import type { RevisionSelector } from '@/api/v2/types/period-overview';
import { WORKFLOW_LABELS } from './display';
import { RESIDUAL_FILTERS, type GridParams } from './period-grid-params';

/** The first option of each grid filter, which names the field (page 9 ruling 8). */
export const ALL_WORKFLOW_STATES = 'All workflow states';
export const ALL_RESIDUAL_STATES = 'All Unaccounted states';

/** "Figures of": the short options (the long forms are in the card's help). */
export const VIEW_LABELS: Readonly<Record<RevisionSelector, string>> = {
  current: 'Current revision',
  approved: 'Approved revision only',
};

/**
 * What the grid's filters are set to, in their options' words, for the phone button that opens them (UI review 9.8):
 * "All workflow states · All Unaccounted states · Current revision", then "Go to date 17 Oct 2026" while a date is set.
 */
export function gridFilterSummary(params: GridParams, dateText: (isoDate: string) => string): string {
  return [
    params.workflow ? WORKFLOW_LABELS[params.workflow] : ALL_WORKFLOW_STATES,
    params.residual ? RESIDUAL_FILTERS[params.residual].label : ALL_RESIDUAL_STATES,
    VIEW_LABELS[params.view],
    ...(params.date ? [`Go to date ${dateText(params.date)}`] : []),
  ].join(' · ');
}
