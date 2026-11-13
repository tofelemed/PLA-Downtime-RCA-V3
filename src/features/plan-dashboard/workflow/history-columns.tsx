import type { ApprovalActionView } from '@/api/v2/types/reconciliation';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf, REVISION_LIFECYCLE_LABELS, WORKFLOW_ACTION_LABELS } from '@/features/ux-kit/labels';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { actorLabel } from '../model/display';
import { historyReason } from '../model/stale-reason';

/** What the history's cells need: the plant clock and who "You" is. */
export interface HistoryContext {
  timezone: string;
  userId: string | null;
  nameOf: (id: string) => string;
}

const ACTION_LABELS: Readonly<Record<string, string>> = {
  ...WORKFLOW_ACTION_LABELS,
  revise: 'Reopened for revision',
  create: 'Draft created',
  accept_proposal: 'Change proposal accepted',
  dismiss_proposal: 'Change proposal dismissed',
};

/** The action's words with the marker end-to-end tests read (`data-action`). */
const actionWords = (a: ApprovalActionView) => (
  <span key="action" data-testid="history-action" data-action={a.action}>
    {labelOf(ACTION_LABELS, a.action)}
  </span>
);

const selfBadge = (a: ApprovalActionView) => <SelfDecisionBadge selfDecided={a.selfDecided} kind={a.action === 'approve' ? 'approved' : 'decided'} />;
const stateText = (a: ApprovalActionView) => `${labelOf(REVISION_LIFECYCLE_LABELS, a.fromLifecycle)} → ${labelOf(REVISION_LIFECYCLE_LABELS, a.toLifecycle)}`;
const byText = (a: ApprovalActionView, ctx: HistoryContext) => actorLabel(a.actorId, ctx.userId, ctx.nameOf, a.service);

/** From 640 px: When, Action, State, By, Reason (the stale sentence in words, UI review 10.3). */
export function historyColumns(ctx: HistoryContext): DataTableColumn<ApprovalActionView>[] {
  return [
    { id: 'at', header: 'When', nowrap: true, cell: (a) => <PlantTime iso={a.at} tz={ctx.timezone} short /> },
    {
      id: 'action',
      header: 'Action',
      cell: (a) => (
        <span className="flex flex-wrap items-center gap-1">
          {actionWords(a)}
          {selfBadge(a)}
        </span>
      ),
    },
    { id: 'change', header: 'State', cell: stateText },
    { id: 'by', header: 'By', cell: (a) => byText(a, ctx) },
    { id: 'reason', header: 'Reason', cell: (a) => historyReason(a.action, a.reason) },
  ];
}

/**
 * Below 640 px each action is one stacked row (UI review 10.9, X16, with pages 3 and 9): "29 Oct 10:34 · Approved · Sara",
 * then the state change, muted, then the reason (left out when there is none). Every column's fact is there.
 */
export function historyStackedColumns(ctx: HistoryContext): DataTableColumn<ApprovalActionView>[] {
  return [
    {
      id: 'action',
      header: 'Action',
      cell: (a) => (
        <StackedCell
          testId="history-row"
          lines={[
            { parts: [<PlantTime key="at" iso={a.at} tz={ctx.timezone} short />, actionWords(a), byText(a, ctx)], badge: selfBadge(a), tone: 'strong', keepWhole: true },
            { parts: [stateText(a)], tone: 'muted', testId: 'history-state' },
            { parts: a.reason ? [historyReason(a.action, a.reason)] : [], testId: 'history-reason' },
          ]}
        />
      ),
    },
  ];
}
