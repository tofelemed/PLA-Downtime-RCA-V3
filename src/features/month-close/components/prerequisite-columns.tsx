import type { MissingPeriodView, MonthCloseView, OpenProposalView, PendingPeriodView } from '@/api/v2/types/month-close';
import type { DataTableColumn } from '@/features/ux-kit/data-table';
import { formatShortDate, formatShortDateTime, type CalendarPreference } from '@/lib/dates';
import { PROPOSAL_TRIGGER_LABELS } from '../model/close-labels';
import { PeriodWorkflow, ProposalReason } from './prerequisite-cells';

/** "Day" for a period accounted per day (was "—"). */
export const shiftText = (p: PendingPeriodView) => p.shiftName ?? 'Day';
export const shortDay = (isoDate: string, pref: CalendarPreference) => formatShortDate(isoDate, pref, false);
export const triggerText = (p: OpenProposalView) => PROPOSAL_TRIGGER_LABELS[p.trigger] ?? p.trigger;

/** Periods not approved; `withShift` false when every row has the same shift (named once, X6). The whole row opens the period. */
export function pendingColumns(pref: CalendarPreference, withShift: boolean): DataTableColumn<PendingPeriodView>[] {
  return [
    { id: 'date', header: 'Date', cell: (p) => shortDay(p.localDate, pref), nowrap: true },
    { id: 'unit', header: 'Unit', cell: (p) => <span className="break-words">{p.unitName ?? 'Unit'}</span> },
    ...(withShift ? [{ id: 'shift', header: 'Shift', cell: shiftText }] : []),
    { id: 'workflow', header: 'Status', cell: (p) => <PeriodWorkflow workflow={p.workflow} targetMissing={p.declaredTargetMissing === true} /> },
  ];
}

/** Scheduled shifts with no production period yet: nothing to open, so the rows are plain. */
export function missingColumns(pref: CalendarPreference): DataTableColumn<MissingPeriodView>[] {
  return [
    { id: 'date', header: 'Date', cell: (m) => shortDay(m.localDate, pref), nowrap: true },
    { id: 'unit', header: 'Unit', cell: (m) => <span className="break-words">{m.unitName ?? 'Unit'}</span> },
    { id: 'shift', header: 'Shift', cell: (m) => m.shiftName },
  ];
}

export function dayColumns(pref: CalendarPreference): DataTableColumn<MonthCloseView['prerequisites']['uncertifiedDays'][number]>[] {
  return [
    { id: 'date', header: 'Date', cell: (d) => shortDay(d.localDate, pref), nowrap: true },
    { id: 'unit', header: 'Unit', cell: (d) => <span className="break-words">{d.unitName ?? 'Unit'}</span> },
  ];
}

/** Open change proposals; the whole row opens the period. */
export function proposalColumns(pref: CalendarPreference, timezone: string): DataTableColumn<OpenProposalView>[] {
  return [
    { id: 'date', header: 'Date', cell: (p) => shortDay(p.localDate, pref), nowrap: true },
    { id: 'trigger', header: 'Change', cell: (p) => <span className="block min-w-32">{triggerText(p)}</span> },
    { id: 'reason', header: 'Reason', cell: (p) => <span className="block min-w-48 max-w-md"><ProposalReason reason={p.manualReason} /></span> },
    { id: 'created', header: 'Created', nowrap: true, cell: (p) => formatShortDateTime(p.createdAt, { timeZone: timezone, ...pref }) },
  ];
}
