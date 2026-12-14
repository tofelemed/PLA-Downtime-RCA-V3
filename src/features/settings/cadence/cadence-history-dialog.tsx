import { useUnitPeriodGrains } from '@/api/v2/queries/unit-cadence';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { cadenceTimeline, type CadenceSegment } from './cadence-model';
import type { CadenceUnit } from './cadence-request-form';

/** A unit's approved stretches, newest first: each runs from its date until the next one starts. */
function approvedNewestFirst(segments: readonly CadenceSegment[]): CadenceSegment[] {
  return segments.filter((segment) => segment.state === 'approved').reverse();
}

/** One unit's history: its name, then From · Cadence (owner 14 Dec 2026). */
function UnitHistory({ unit }: { unit: CadenceUnit }) {
  const pref = useCalendarPreference();
  const grains = useUnitPeriodGrains(unit.id);
  const rows = approvedNewestFirst(cadenceTimeline(grains.data?.items ?? [], null));
  const columns: DataTableColumn<CadenceSegment>[] = [
    { id: 'from', header: 'From', nowrap: true, cell: (row) => formatShortDate(row.fromDate, pref) },
    { id: 'cadence', header: 'Cadence', cell: (row) => `Per ${row.grain}` },
  ];
  return (
    <section className="space-y-1.5" data-testid="cadence-history-unit">
      <h3 className="text-[13px] font-semibold">{unit.name}</h3>
      <DataTable
        caption={`PLA cadence of ${unit.name}`}
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.id}
        pager="none"
        density="compact"
        status={{ isLoading: grains.isLoading, isError: grains.isError, error: grains.error, onRetry: () => void grains.refetch() }}
        empty={{ text: 'Per shift: no PLA cadence set' }}
      />
    </section>
  );
}

/** "History" of the PLA cadence card (owner 14 Dec 2026): every unit's approved cadence stretches, in a compact dialog. */
export function CadenceHistoryDialog({ units, onClose }: { units: readonly CadenceUnit[]; onClose: () => void }) {
  return (
    <DialogShell open onOpenChange={(next) => !next && onClose()} size="sm" title="PLA cadence history" testId="cadence-history-dialog">
      <div className="space-y-4">
        {units.map((unit) => (
          <UnitHistory key={unit.id} unit={unit} />
        ))}
      </div>
    </DialogShell>
  );
}
