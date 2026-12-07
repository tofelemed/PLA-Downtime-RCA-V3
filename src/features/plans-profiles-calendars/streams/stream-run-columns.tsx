import type { StreamRunView } from '@/api/v2/types/plant-model';
import type { OperationTimes } from '@/features/master-data/reliability/work-orders/work-order-times';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { EndRunAction } from './end-run-action';

type Column = DataTableColumn<StreamRunView>;

export interface RunColumnsInput {
  refs: PlanningRefs;
  /** the short plant form ("20 Oct 06:00"), the year only outside the current plant year (ruling 21) */
  times: OperationTimes;
  /** period writers end a running run */
  canWrite: boolean;
  /** 640 px and wider: the table; narrower: one stacked column (ruling 25) */
  wide: boolean;
}

const RUNNING_TEXT = 'Running';
const NO_LOT = 'Not recorded';

const streamCodeOf = (run: StreamRunView) => (
  <span className="font-medium" data-testid="stream-run-row">
    {run.streamCode}
  </span>
);

/** "Running" for an open run; period writers get "End run" there instead (page 53 ruling 8). */
function endOf(run: StreamRunView, { refs, times, canWrite }: RunColumnsInput) {
  if (run.endTime) return times.at(run.endTime);
  // ending a run converts a typed plant-local time: offered once the plant zone is known (1.9 review fix 10)
  return canWrite && !refs.loading ? <EndRunAction runId={run.id} timezone={refs.timezone} /> : RUNNING_TEXT;
}

function wideColumns(input: RunColumnsInput): Column[] {
  const { refs, times } = input;
  return [
    { id: 'stream', header: 'Stream', nowrap: true, cell: (r) => streamCodeOf(r) },
    { id: 'product', header: 'Product', cell: (r) => refs.productName(r.productId) },
    { id: 'lot', header: 'Lot', nowrap: true, cell: (r) => r.lotCode ?? NO_LOT },
    { id: 'start', header: 'Start', nowrap: true, cell: (r) => times.at(r.startTime) },
    { id: 'end', header: 'End', nowrap: true, cell: (r) => endOf(r, input) },
  ];
}

/** Ruling 25: stream · product; lot; start – end ("Running" while open); "End run" for period writers. */
function stackedColumn(input: RunColumnsInput): Column {
  const { refs, times, canWrite } = input;
  return {
    id: 'stream',
    header: 'Stream run',
    cell: (r) => (
      <StackedCell
        lines={[
          { parts: [streamCodeOf(r), refs.productName(r.productId)], tone: 'strong' },
          { parts: [`Lot ${r.lotCode ?? NO_LOT.toLowerCase()}`], tone: 'muted' },
          { parts: [`${times.at(r.startTime)} – ${r.endTime ? times.at(r.endTime) : RUNNING_TEXT}`], keepWhole: true },
        ]}
        action={!r.endTime && canWrite && !refs.loading ? <EndRunAction runId={r.id} timezone={refs.timezone} /> : undefined}
      />
    ),
  };
}

/** The stream runs table's columns (page 53 rulings 8, 21, 25). */
export function streamRunColumns(input: RunColumnsInput): Column[] {
  return input.wide ? wideColumns(input) : [stackedColumn(input)];
}
