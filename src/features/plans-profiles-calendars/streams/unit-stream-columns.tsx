import type { UnitStreamView } from '@/api/v2/types/plant-model';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { VersionCell, VersionNumberCell, VersionStateCell } from '../components/version-cell';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { percentOfShare } from '../model/stream-form';
import { VersionActions } from '../profiles/version-actions';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

type Column = DataTableColumn<UnitStreamView>;

export interface StreamColumnsInput {
  refs: PlanningRefs;
  /** profile approvers only (page 53 ruling 9) */
  withActions: boolean;
  /** 640 px and wider: the table; narrower: one stacked column (ruling 25) */
  wide: boolean;
}

/** The stream code, the row marker the specs read. */
const streamCodeOf = (stream: UnitStreamView) => (
  <span className="font-mono" data-testid="unit-stream-row">
    {stream.code}
  </span>
);

/** "L1 · Line 1" in the stacked phone row only. */
const streamNameOf = (stream: UnitStreamView) => <span data-testid="unit-stream-row">{codeNameLabel(stream)}</span>;

const shareOf = (s: UnitStreamView) => <LocalizedNumber text={`${percentOfShare(s.capacityShare)} %`} />;
const effectiveOf = (s: UnitStreamView, refs: PlanningRefs) => <PlantTimeRange short className="whitespace-nowrap" from={s.effectiveFrom} to={s.effectiveTo} tz={refs.timezone} />;
const actionsOf = (s: UnitStreamView, refs: PlanningRefs) => (
  <VersionActions resource="unit-streams" id={s.id} state={s.state} timezone={refs.timezone} authorId={s.createdBy} confirmApprove version={s.version} />
);

function wideColumns({ refs, withActions }: StreamColumnsInput): Column[] {
  const columns: Column[] = [
    { id: 'code', header: 'Code', nowrap: true, cell: (s) => streamCodeOf(s) },
    { id: 'name', header: 'Name', cell: (s) => s.name },
    { id: 'version', header: 'Version', cell: (s) => <VersionNumberCell version={s} timezone={refs.timezone} /> },
    { id: 'state', header: 'State', cell: (s) => <VersionStateCell version={s} /> },
    { id: 'share', header: "Share of the unit's rate", align: 'right', nowrap: true, cell: shareOf },
    { id: 'effective', header: 'Effective', nowrap: true, cell: (s) => effectiveOf(s, refs) },
  ];
  return withActions ? [...columns, { id: 'actions', header: 'Actions', nowrap: true, cell: (s) => actionsOf(s, refs) }] : columns;
}

/** Ruling 25: stream; version and badges; share of the unit's rate; effective; actions. */
function stackedColumn({ refs, withActions }: StreamColumnsInput): Column {
  return {
    id: 'code',
    header: 'Stream',
    cell: (s) => (
      <StackedCell
        testId="unit-stream-stacked"
        lines={[
          { parts: [streamNameOf(s)], tone: 'strong' },
          { parts: [<VersionCell key="version" version={s} timezone={refs.timezone} />] },
          { parts: [<>{shareOf(s)} of the unit's rate</>] },
          { parts: [effectiveOf(s, refs)], keepWhole: true },
        ]}
        action={withActions ? actionsOf(s, refs) : undefined}
      />
    ),
  };
}

/** The streams table's columns (page 53 rulings 8, 9, 25). */
export function unitStreamColumns(input: StreamColumnsInput): Column[] {
  return input.wide ? wideColumns(input) : [stackedColumn(input)];
}
