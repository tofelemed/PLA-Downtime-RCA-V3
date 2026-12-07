import type { GatewayArrivalView, GatewayPointIssueView } from '@/api/v2/types/gateway';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { messageTypeLabel, POINT_ISSUE_LABELS } from '../model/gateway-labels';
import { dateTimeOf, type HealthClock } from '../model/gateway-health-text';

function arrivalColumns(clock: HealthClock, number: (value: number) => string): ReadonlyArray<DataTableColumn<GatewayArrivalView>> {
  return [
    { id: 'type', header: 'Message type', cell: (row) => messageTypeLabel(row.messageType) },
    { id: 'unit', header: 'Unit code', cell: (row) => row.unitCode || '—' },
    { id: 'received', header: 'Last received', cell: (row) => dateTimeOf(row.lastReceivedAt, clock), nowrap: true },
    { id: 'event', header: 'Last event id', cell: (row) => <code className="break-all text-xs">{row.lastEventId}</code> },
    { id: 'messages', header: 'Messages', cell: (row) => number(row.messages), align: 'right' },
  ];
}

/** The newest arrival per message type and unit: is each feed still arriving. */
export function ArrivalsTable({ rows, clock }: { rows: readonly GatewayArrivalView[]; clock: HealthClock }) {
  const { number } = useNumberFormat();
  return (
    <DataTable
      caption="Newest arrival per message type and unit"
      columns={arrivalColumns(clock, (value) => number(value))}
      rows={rows}
      getRowKey={(row) => `${row.messageType}:${row.unitCode}`}
      pager="none"
      empty={{ text: 'No message has arrived from the gateway yet.' }}
    />
  );
}

function issueColumns(clock: HealthClock, number: (value: number) => string): ReadonlyArray<DataTableColumn<GatewayPointIssueView>> {
  return [
    { id: 'point', header: 'Point', cell: (row) => <code className="break-all text-xs">{row.point}</code> },
    { id: 'unit', header: 'Unit code', cell: (row) => row.unitCode },
    { id: 'issue', header: 'Issue', cell: (row) => (row.deliveredUom ? `${POINT_ISSUE_LABELS[row.issue]} (sent in ${row.deliveredUom})` : POINT_ISSUE_LABELS[row.issue]) },
    { id: 'seen', header: 'Last seen', cell: (row) => dateTimeOf(row.lastSeen, clock), nowrap: true },
    { id: 'samples', header: 'Samples', cell: (row) => number(row.samples), align: 'right' },
  ];
}

/** Measurement points that need a person; binding the point to a signal of its unit clears it. */
export function PointIssuesTable({ rows, clock }: { rows: readonly GatewayPointIssueView[]; clock: HealthClock }) {
  const { number } = useNumberFormat();
  return (
    <DataTable
      caption="Measurement points that need a signal"
      columns={issueColumns(clock, (value) => number(value))}
      rows={rows}
      getRowKey={(row) => `${row.point}:${row.issue}`}
      empty={{ text: 'Every measurement point is bound to a signal in its unit of measure.' }}
    />
  );
}
