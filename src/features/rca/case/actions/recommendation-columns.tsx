import type { ReactNode } from 'react';
import type { RcaRecommendationItem } from '@/api/v2/types/rca';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf } from '@/features/ux-kit/labels';
import { RCA_RECOMMENDATION_STATUS_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { RCA_RECOMMENDATION_STATUS_TONES } from '@/features/ux-kit/labels/status-tones';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { priorityBadgeText, priorityText } from '../../model/absence-words';
import { CreateTaskButton } from './create-task-button';
import { RecommendationActions } from './recommendation-actions';

type Row = RcaRecommendationItem;

export interface RecommendationColumnContext {
  owner: (id: string | null) => string;
  /** the short plant day ("19 Oct", ruling 43) */
  day: (v: string | null) => string;
  readOnly: boolean;
  basePath: string;
  /** the estimated cost is money: left out without the money capability (QA re-test) */
  money: boolean;
  /** below 640 px each recommendation stacks in one column (ruling 33) */
  stacked?: boolean;
}

/** The status in words with the tone and glyph of the recommendation tone map (page 19 ruling 10). */
function statusBadgeOf(row: Row): ReactNode {
  const tone = toneOf(RCA_RECOMMENDATION_STATUS_TONES, row.status ?? 'Open');
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {labelOf(RCA_RECOMMENDATION_STATUS_LABELS, row.status, 'Open')}
    </StatusBadge>
  );
}

const muted = (text: string): ReactNode => <span className="text-muted-foreground">{text}</span>;

function wideColumns({ owner, day, readOnly, basePath, money }: RecommendationColumnContext): DataTableColumn<Row>[] {
  return [
    { id: 'title', header: 'Recommendation', cell: (row) => <span>{row.title}</span> },
    { id: 'status', header: 'Status', cell: statusBadgeOf, nowrap: true },
    { id: 'priority', header: 'Priority', cell: (row) => (row.priority ? row.priority : muted(priorityText(null))), nowrap: true },
    { id: 'owner', header: 'Owner', cell: (row) => (row.ownerId ? owner(row.ownerId) : muted('No owner')) },
    { id: 'due', header: 'Due', cell: (row) => (row.dueDate ? day(row.dueDate) : muted('No due date')), nowrap: true },
    ...(money ? [{ id: 'cost', header: `Est. cost (${REPORTING_CURRENCY})`, cell: (row: Row) => row.estimatedCost ?? <span className="text-muted-foreground">Not stated</span>, align: 'right' as const, nowrap: true }] : []),
    { id: 'actions', header: 'Actions', cell: (row) => <RecommendationActions recommendation={row} basePath={basePath} readOnly={readOnly} /> },
  ];
}

/** "High priority · Omid · due 19 Oct · est. cost 1250.50": the facts the row has, in order (a missing one is left out). */
function planFacts(row: Row, { owner, day, money }: RecommendationColumnContext): string[] {
  return [
    priorityBadgeText(row.priority),
    ...(row.ownerId ? [owner(row.ownerId)] : []),
    ...(row.dueDate ? [`due ${day(row.dueDate)}`] : []),
    ...(money && row.estimatedCost ? [`est. cost ${row.estimatedCost}`] : []),
  ];
}

function stackedColumns(context: RecommendationColumnContext): DataTableColumn<Row>[] {
  const cell = (row: Row) => (
    <StackedCell
      testId="rec-stacked"
      lines={[
        { parts: [row.title], badge: statusBadgeOf(row), tone: 'strong' },
        { parts: planFacts(row, context), tone: 'muted' },
        { parts: [<RecommendationActions key="actions" recommendation={row} basePath={context.basePath} readOnly={context.readOnly} />] },
      ]}
      action={context.readOnly ? undefined : <CreateTaskButton recommendation={row} />}
    />
  );
  return [{ id: 'title', header: 'Recommendation', cell }];
}

/**
 * Columns of the recommendations table (page 19 rulings 32, 33): status badge with its glyph, absence in words, short
 * plant days; a writer also gets the Task column ("Create task from recommendation"). Below 640 px one stacked column.
 */
export function recommendationColumns(context: RecommendationColumnContext): DataTableColumn<Row>[] {
  if (context.stacked) return stackedColumns(context);
  const base = wideColumns(context);
  return context.readOnly ? base : [...base, { id: 'task', header: 'Task', headerLabel: 'Task', cell: (row) => <CreateTaskButton recommendation={row} />, nowrap: true }];
}
