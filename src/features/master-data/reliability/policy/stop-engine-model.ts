import type { StopEngineSettings } from '@/api/v2/types/stop-policy';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import type { PolicySummaryRow } from './policy-summary';

export type SecondsKey = 'debounceSeconds' | 'restartConfirmSeconds' | 'duplicateToleranceSeconds' | 'incidentWindowSeconds';

export const SECONDS_LABELS: Readonly<Record<SecondsKey, string>> = {
  debounceSeconds: 'Stop debounce (seconds)',
  restartConfirmSeconds: 'Restart confirmation (seconds)',
  duplicateToleranceSeconds: 'Duplicate merge tolerance (seconds)',
  incidentWindowSeconds: 'Incident grouping window (seconds)',
};
/** The field's own message (page 51 ruling 15). */
export const SECONDS_ERROR = 'Whole seconds from 0 to 86400';
/** Why Next is closed while a field is wrong. */
export const CORRECT_FIRST = 'Correct the marked fields first.';

export const wholeSeconds = (value: number) => Number.isInteger(value) && value >= 0 && value <= 86400;

/** Why a step of these seconds fields is closed, or null. */
export const secondsBlocked = (values: StopEngineSettings, keys: readonly SecondsKey[]) => (keys.every((key) => wholeSeconds(values[key])) ? null : CORRECT_FIRST);

const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

/** The settings as label/value rows: the card's summary and the review step. */
export function stopEngineRows(values: StopEngineSettings, format: Pick<ReliabilityFormat, 'duration'>): PolicySummaryRow[] {
  return [
    { label: 'Derive stops from unit state', value: yesNo(values.deriveFromState) },
    { label: 'Stop debounce', value: format.duration(values.debounceSeconds) },
    { label: 'Restart confirmation', value: format.duration(values.restartConfirmSeconds) },
    { label: 'Duplicate merge tolerance', value: format.duration(values.duplicateToleranceSeconds) },
    { label: 'Merge duplicates automatically', value: yesNo(values.autoMergeDuplicates) },
    { label: 'Incident grouping window', value: format.duration(values.incidentWindowSeconds) },
  ];
}
