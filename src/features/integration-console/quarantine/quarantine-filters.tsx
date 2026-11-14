import type { ExceptionFilters } from '@/api/v2/queries/ingestion-exceptions';
import type { ConnectionView, ExceptionState, IngestionErrorCode } from '@/api/v2/types/integrations';
import { PageBand } from '@/features/ux-kit/band';
import { NativeSelect } from '../components/native-select';
import { ERROR_CODE_INFO, ERROR_CODES } from '../model/exception-flow';
import { QUARANTINE_STATES, quarantineSummary } from './quarantine-summary';

export interface QuarantineFiltersProps {
  filters: ExceptionFilters;
  connections: readonly ConnectionView[];
  /** the connection is pinned by the page: no connection select (page 56 ruling 23) */
  fixedConnection?: boolean;
  onChange: (filters: ExceptionFilters) => void;
}

/**
 * The quarantine band (page 56 rulings 3, 4 and 23): connection, problem and state as unlabelled selects named by their
 * options ("All connections", "All problems", "Open"), at fixed widths; the server filters and URL keys are unchanged.
 */
export function QuarantineFilters({ filters, connections, fixedConnection = false, onChange }: QuarantineFiltersProps) {
  const connectionName = filters.connectionId ? connections.find((connection) => connection.id === filters.connectionId)?.displayName ?? 'Unknown connection' : 'All connections';
  return (
    <PageBand label="Quarantine scope" summary={quarantineSummary(filters, fixedConnection ? null : connectionName)} testId="quarantine-filters">
      {!fixedConnection && (
        <div className="w-full sm:w-44">
          <NativeSelect
            id="q-connection"
            testId="q-connection"
            ariaLabel="Connection"
            value={filters.connectionId ?? ''}
            placeholder="All connections"
            options={connections.map((connection) => ({ value: connection.id, label: connection.displayName }))}
            onChange={(connectionId) => onChange({ ...filters, connectionId: connectionId || undefined })}
          />
        </div>
      )}
      <div className="w-full sm:w-56">
        <NativeSelect
          id="q-code"
          testId="q-code"
          ariaLabel="Problem"
          value={filters.errorCode ?? ''}
          placeholder="All problems"
          options={ERROR_CODES.map((code) => ({ value: code, label: ERROR_CODE_INFO[code].label }))}
          onChange={(code) => onChange({ ...filters, errorCode: (code || undefined) as IngestionErrorCode | undefined })}
        />
      </div>
      <div className="w-full sm:w-44">
        <NativeSelect
          id="q-state"
          ariaLabel="State"
          value={filters.state ?? 'any'}
          options={QUARANTINE_STATES}
          onChange={(state) => onChange({ ...filters, state: state === 'any' ? undefined : (state as ExceptionState) })}
        />
      </div>
    </PageBand>
  );
}
