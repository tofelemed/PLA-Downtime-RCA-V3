import type { ExceptionFilters } from '@/api/v2/queries/ingestion-exceptions';
import type { ExceptionState } from '@/api/v2/types/integrations';
import { ERROR_CODE_INFO } from '../model/exception-flow';

/** The state select's options: Open first (the default), then every state. */
export const QUARANTINE_STATES: ReadonlyArray<{ value: ExceptionState | 'any'; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'any', label: 'All states' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'irrecoverable', label: 'Cannot be recovered' },
];

const stateLabel = (state: ExceptionState | undefined) => QUARANTINE_STATES.find((option) => option.value === (state ?? 'any'))?.label ?? 'All states';

/** What the band is set to, in its selects' words ("Open · All problems"), for the folded band below 640 px. */
export function quarantineSummary(filters: ExceptionFilters, connectionName: string | null): string {
  const problem = filters.errorCode ? ERROR_CODE_INFO[filters.errorCode].label : 'All problems';
  const parts = [stateLabel(filters.state), problem];
  return connectionName === null ? parts.join(' · ') : [connectionName, ...parts].join(' · ');
}
