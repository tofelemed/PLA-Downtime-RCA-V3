import type { MissingPeriodView, MonthCloseView, OpenProposalView, PendingPeriodView } from '@/api/v2/types/month-close';
import type { DataTableColumn } from '@/features/ux-kit/data-table';
import { periodName } from '@/features/ux-kit/labels';
import { formatShortDate, formatShortDateTime, type CalendarPreference } from '@/lib/dates';
import { PROPOSAL_TRIGGER_LABELS } from '../model/close-labels';
import { PeriodWorkflow, ProposalReason } from './prerequisite-cells';

export const shortDay = (isoDate: string, pref: CalendarPreference) => formatShortDate(isoDate, pref, false);
/** The shared period name (owner P02 D14): "20 Oct" for a whole-day period, "21 Oct · Shift A" / "8 Nov · Day shift" for a shift. */
export const periodText = (p: { localDate: string; shiftName?: string | null }, pref: CalendarPreference) =>
  periodName({ localDate: p.localDate, shiftName: p.shiftName }, (day) => shortDay(day, pref));
export const triggerText = (p: OpenProposalView) => PROPOSAL_TRIGGER_LABELS[p.trigger] ?? p.trigger;

/** Periods not approved, each by its one name (owner P02 D14); the whole row opens the period. */
export function pendingColumns(pref: CalendarPreference): DataTableColumn<PendingPeriodView>[] {
  return [
    { id: 'period', header: 'Period', cell: (p) => periodText(p, pref), nowrap: true },
    { id: 'unit', header: 'Unit', cell: (p) => <span className="break-words">{p.unitName ?? 'Unit'}</span> },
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
    { id: 'period', header: 'Period', cell: (p) => periodText(p, pref), nowrap: true },
    { id: 'trigger', header: 'Change', cell: (p) => <span className="block min-w-32">{triggerText(p)}</span> },
    { id: 'reason', header: 'Reason', cell: (p) => <span className="block min-w-48 max-w-md"><ProposalReason reason={p.manualReason} /></span> },
    { id: 'created', header: 'Created', nowrap: true, cell: (p) => formatShortDateTime(p.createdAt, { timeZone: timezone, ...pref }) },
  ];
}
