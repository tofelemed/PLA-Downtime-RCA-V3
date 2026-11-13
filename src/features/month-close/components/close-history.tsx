import type { MonthCloseActionView, MonthCloseView } from '@/api/v2/types/month-close';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { StackedCell } from '@/features/ux-kit/data-table/stacked-cell';
import { resolvedActorText } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout/section';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { CLOSE_ACTION_LABELS } from '../model/close-labels';
import { historyHelp } from '../model/close-list-help';

type When = (iso: string) => string;

const stepOf = (h: MonthCloseActionView) => CLOSE_ACTION_LABELS[h.action] ?? h.action;
const byOf = (h: MonthCloseActionView) => resolvedActorText(h.actor?.id, h.actor?.name);
const SelfBadge = ({ h }: { h: MonthCloseActionView }) => <SelfDecisionBadge selfDecided={h.selfDecided} kind="decided" />;

function wideColumns(when: When): DataTableColumn<MonthCloseActionView>[] {
  return [
    { id: 'when', header: 'When', nowrap: true, cell: (h) => when(h.createdAt) },
    { id: 'step', header: 'Step', nowrap: true, cell: stepOf },
    { id: 'by', header: 'By', cell: (h) => <span className="flex flex-wrap items-center gap-2"><span>{byOf(h)}</span><SelfBadge h={h} /></span> },
    { id: 'reason', header: 'Comment or reason', cell: (h) => <span className="[overflow-wrap:anywhere]">{h.reason ?? ''}</span> },
  ];
}

function narrowColumns(when: When): DataTableColumn<MonthCloseActionView>[] {
  return [{
    id: 'step',
    header: 'Close step',
    cell: (h) => (
      <StackedCell lines={[
        { parts: [stepOf(h)], tone: 'strong' },
        { parts: [byOf(h), when(h.createdAt)], badge: <SelfBadge h={h} />, tone: 'muted' },
        { parts: h.reason ? [h.reason] : [] },
      ]} />
    ),
  }];
}

/** History (page 37 ruling 20): the month's close steps, newest first, as rows; dates with the year (audit trail). */
export function CloseHistory({ view }: { view: MonthCloseView }) {
  const pref = useCalendarPreference();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const when: When = (iso) => formatShortDateTime(iso, { timeZone: view.deadlines.timezone, ...pref }, true);
  return (
    <Section framed title="Close history" titleHidden help={historyHelp()}>
      {view.history.length === 0 ? (
        <p className="text-sm" data-testid="close-history-empty">No close step recorded for this month.</p>
      ) : (
        <div data-testid="close-history">
          <DataTable caption="Close history" columns={wide ? wideColumns(when) : narrowColumns(when)} rows={view.history} getRowKey={(h) => h.id} pager="none" />
        </div>
      )}
    </Section>
  );
}
