import type { MonthCloseView, PendingPeriodView } from '@/api/v2/types/month-close';
import { DataTable } from '@/features/ux-kit/data-table';
import { sharedValueOf } from '@/features/ux-kit/data-table/constant-column';
import { Section } from '@/features/ux-kit/page-layout/section';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useCalendarPreference } from '@/lib/dates';
import { emptyListLine } from '../model/close-blockers';
import { periodsHelp } from '../model/close-list-help';
import { CappedLabel, SampleUnavailable } from './close-list-parts';
import { useOpenPeriodReview } from './use-open-period-review';
import { missingColumns, pendingColumns, shiftText, shortDay } from './prerequisite-columns';
import { pendingStackedColumns } from './prerequisite-stacked';

function PendingPeriods({ view }: { view: MonthCloseView }) {
  const pref = useCalendarPreference();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const open = useOpenPeriodReview<PendingPeriodView>();
  const { pending, pendingCount } = view.prerequisites;
  const withShift = sharedValueOf(pending, shiftText) === undefined;
  return (
    <Section framed title="Periods not approved" titleAside={<CappedLabel shown={pending.length} total={pendingCount} />} help={periodsHelp()} attributes={{ 'data-testid': 'pending-periods' }}>
      {pendingCount === 0 && <p className="text-sm" data-testid="pending-none">{emptyListLine(view, 'periods')}</p>}
      {pendingCount > 0 && pending.length === 0 && <SampleUnavailable total={pendingCount} />}
      {pending.length > 0 && (
        <DataTable
          caption="Periods not approved"
          columns={wide ? pendingColumns(pref, withShift) : pendingStackedColumns(pref, withShift)}
          rows={pending}
          getRowKey={(p) => p.periodId}
          onRowClick={open}
          rowLabel={(p) => `Open the period of ${p.unitName ?? 'Unit'}, ${shortDay(p.localDate, pref)}`}
          pager="none"
          maxHeight="30rem"
          density="compact"
        />
      )}
    </Section>
  );
}

/** Scheduled shifts with no production period yet (they hold the close): only when there are some. */
function MissingPeriods({ view }: { view: MonthCloseView }) {
  const pref = useCalendarPreference();
  const { missingPeriodCount: count, missingPeriods: rows } = view.prerequisites;
  if (count === 0) return null;
  return (
    <Section framed id="missing-periods" title="Missing periods" titleAside={<CappedLabel shown={rows.length} total={count} />} attributes={{ 'data-testid': 'close-missing-periods' }}>
      {rows.length === 0 ? <SampleUnavailable total={count} /> : (
        <DataTable caption="Missing periods" columns={missingColumns(pref)} rows={rows} getRowKey={(m) => `${m.unitId}-${m.utcStart}`} density="compact" />
      )}
    </Section>
  );
}

/** Periods (owner decisions 1, 2): the periods not approved, each row opening its Review & close page, then the missing ones. */
export function ClosePeriodsTab({ view }: { view: MonthCloseView }) {
  return (
    <div className="space-y-5">
      <PendingPeriods view={view} />
      <MissingPeriods view={view} />
    </div>
  );
}
