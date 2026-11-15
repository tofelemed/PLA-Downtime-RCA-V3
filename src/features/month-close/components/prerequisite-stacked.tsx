import type { OpenProposalView, PendingPeriodView } from '@/api/v2/types/month-close';
import type { DataTableColumn } from '@/features/ux-kit/data-table';
import { StackedCell } from '@/features/ux-kit/data-table/stacked-cell';
import { formatShortDateTime, type CalendarPreference } from '@/lib/dates';
import { PeriodLink, PeriodWorkflow, ProposalReason } from './prerequisite-cells';
import { shiftText, shortDay, triggerText } from './prerequisite-columns';

/** Below 640 px: one column per list, every fact of the wide row in stacked lines (page 37 ruling 22). */
export function pendingStackedColumns(pref: CalendarPreference, withShift: boolean): DataTableColumn<PendingPeriodView>[] {
  return [{
    id: 'period',
    header: 'Period',
    cell: (p) => (
      <StackedCell
        lines={[{ parts: [shortDay(p.localDate, pref), p.unitName ?? 'Unit', ...(withShift ? [shiftText(p)] : [])], tone: 'strong', badge: <PeriodWorkflow workflow={p.workflow} targetMissing={p.declaredTargetMissing === true} /> }]}
        action={<PeriodLink planId={p.planId} periodId={p.periodId} testId="pending-open" />}
      />
    ),
  }];
}

export function proposalStackedColumns(pref: CalendarPreference, timezone: string): DataTableColumn<OpenProposalView>[] {
  return [{
    id: 'proposal',
    header: 'Change proposal',
    cell: (p) => (
      <StackedCell
        lines={[
          { parts: [shortDay(p.localDate, pref), triggerText(p)], tone: 'strong' },
          { parts: [<ProposalReason key="reason" reason={p.manualReason} />] },
          { parts: [`Created ${formatShortDateTime(p.createdAt, { timeZone: timezone, ...pref })}`], tone: 'muted' },
        ]}
        action={<PeriodLink planId={p.planId} periodId={p.periodId} />}
      />
    ),
  }];
}
