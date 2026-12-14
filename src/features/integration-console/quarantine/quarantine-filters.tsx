import type { ExceptionFilters } from '@/api/v2/queries/ingestion-exceptions';
import type { ConnectionView, ExceptionState, IngestionErrorCode } from '@/api/v2/types/integrations';
import { NativeSelect } from '../components/native-select';
import { ERROR_CODE_INFO, ERROR_CODES } from '../model/exception-flow';
import { QUARANTINE_STATES } from './quarantine-summary';

export interface QuarantineFiltersProps {
  filters: ExceptionFilters;
  connections: readonly ConnectionView[];
  onChange: (filters: ExceptionFilters) => void;
}

/**
 * The Rejected messages card's filters, on the left of its head (owner 14 Dec 2026): connection, problem and state as
 * unlabelled selects named by their options ("All connections", "All problems", "Open"), sized to them; the server
 * filters and URL keys are unchanged.
 */
export function QuarantineFilters({ filters, connections, onChange }: QuarantineFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 [&_select]:w-auto" data-testid="quarantine-filters">
      <NativeSelect
        id="q-connection"
        testId="q-connection"
        ariaLabel="Connection"
        value={filters.connectionId ?? ''}
        placeholder="All connections"
        options={connections.map((connection) => ({ value: connection.id, label: connection.displayName }))}
        onChange={(connectionId) => onChange({ ...filters, connectionId: connectionId || undefined })}
      />
      <NativeSelect
        id="q-code"
        testId="q-code"
        ariaLabel="Problem"
        value={filters.errorCode ?? ''}
        placeholder="All problems"
        options={ERROR_CODES.map((code) => ({ value: code, label: ERROR_CODE_INFO[code].label }))}
        onChange={(code) => onChange({ ...filters, errorCode: (code || undefined) as IngestionErrorCode | undefined })}
      />
      <NativeSelect
        id="q-state"
        ariaLabel="State"
        value={filters.state ?? 'any'}
        options={QUARANTINE_STATES}
        onChange={(state) => onChange({ ...filters, state: state === 'any' ? undefined : (state as ExceptionState) })}
      />
    </div>
  );
}
