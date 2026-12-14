import { Link } from 'react-router-dom';
import { useCodeMappingPreview } from '@/api/v2/queries/codes-admin';
import type { AxisDefaultView, CodeMappingPreviewView } from '@/api/v2/types/codes-admin';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { labelOf } from '@/features/ux-kit/labels';
import { MAPPING_SOURCE_LABELS } from '@/features/ux-kit/labels/codes-finance-labels';
import { OEE_COMPONENT_LABELS, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels/event-labels';
import { type NumberFormat, useNumberFormat } from '@/features/ux-kit/use-number-format';
import { Button } from '@/features/ux-kit/controls/button';
import { Section } from '@/features/ux-kit/page-layout';
import { eventsByReasonLink } from '@/features/pla-analytics/model/links';
import { parseScope } from '@/features/pla-analytics/model/analytics-scope';

/**
 * The events behind the count (page 50 ruling 21, downtime-sme D1): the event list for this reason over the preview's
 * own window (the last 30 days), every unit the user may see.
 */
function eventsLink(data: CodeMappingPreviewView): string {
  return eventsByReasonLink(parseScope(new URLSearchParams({ from: data.from, to: data.to, window: '30d' }), Date.now()), data.codeId);
}

type Axis = 'scheduleClass' | 'oeeComponent';

interface AxisRow {
  axis: Axis;
  label: string;
  values: Readonly<Record<string, string>>;
}

const AXES: readonly AxisRow[] = [
  { axis: 'scheduleClass', label: 'Schedule class', values: SCHEDULE_CLASS_LABELS },
  { axis: 'oeeComponent', label: 'OEE component', values: OEE_COMPONENT_LABELS },
];

function proposedText(row: AxisRow, proposed: AxisDefaultView | undefined): string {
  if (!proposed) return 'None';
  const version = proposed.ruleVersion ? `, version ${proposed.ruleVersion}` : '';
  return `${labelOf(row.values, proposed.value)} (${MAPPING_SOURCE_LABELS[proposed.source]}${version})`;
}

function currentText(row: AxisRow, counts: Record<string, number>, number: NumberFormat['number']): string {
  const parts = Object.entries(counts).map(([value, count]) => `${labelOf(row.values, value === 'null' ? '' : value, 'Not set')}: ${number(count)}`);
  return parts.join(', ') || 'None';
}

function columnsOf(data: CodeMappingPreviewView, number: NumberFormat['number']): Array<DataTableColumn<AxisRow>> {
  return [
    { id: 'axis', header: 'Classification', cell: (row) => row.label },
    { id: 'proposed', header: 'Default in force now', cell: (row) => proposedText(row, data.proposed[row.axis]) },
    { id: 'current', header: "Today's classification", cell: (row) => currentText(row, data.current[row.axis], number) },
    {
      id: 'differ',
      header: 'Would differ',
      align: 'right',
      cell: (row) => (
        <span data-testid="preview-axis" data-axis={row.axis} data-proposed={data.proposed[row.axis]?.value ?? ''} data-differ={data.wouldDiffer[row.axis]}>
          {data.proposed[row.axis] ? number(data.wouldDiffer[row.axis]) : 'No default'}
        </span>
      ),
    },
  ];
}

/** "Open events" (small, grey) in the card head: the events behind the count. */
function EventsButton({ data }: { data: CodeMappingPreviewView | undefined }) {
  if (!data) return null;
  return (
    <Button asChild size="sm" variant="secondary">
      <Link to={eventsLink(data)} data-testid="mapping-events-link">
        Open events
      </Link>
    </Button>
  );
}

/**
 * The framed "Effect on the last 30 days" card (owner 14 Dec 2026): the events coded with this reason as a label and
 * value row, then how the default in force now would classify them. Every count comes from the server
 * (`GET /reason-codes/{id}/mapping-preview`), none is computed here.
 */
export function MappingPreview({ codeId }: { codeId: string }) {
  const { number } = useNumberFormat();
  const preview = useCodeMappingPreview(codeId, 30);
  const data = preview.data;
  return (
    <Section framed title="Effect on the last 30 days" actions={<EventsButton data={data} />} attributes={{ 'data-testid': 'mapping-preview-card' }}>
      <DataState state={dataStateOf(preview)} error={preview.error} onRetry={() => void preview.refetch()}>
        {data && (
          <div className="space-y-2 text-[13px]" data-testid="mapping-preview" data-events={data.events}>
            <dl className="flex gap-4">
              <dt className="text-muted-foreground">Events coded with this reason</dt>
              <dd>{number(data.events)}</dd>
            </dl>
            <DataTable caption="Mapping preview" columns={columnsOf(data, number)} rows={AXES} getRowKey={(row) => row.axis} pager="none" density="compact" />
          </div>
        )}
      </DataState>
    </Section>
  );
}
