import type { MonthCloseView, OpenProposalView } from '@/api/v2/types/month-close';
import { DataTable } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout/section';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useCalendarPreference } from '@/lib/dates';
import { emptyListLine } from '../model/close-blockers';
import { daysHelp } from '../model/close-list-help';
import type { CloseSection } from '../model/close-section';
import { CappedLabel, ListAside, NotBlockingBadge, SampleUnavailable } from './close-list-parts';
import { useOpenPeriodReview } from './use-open-period-review';
import { ClosePeriodsTab } from './close-periods-tab';
import { UncoveredDays } from './no-plan-notice';
import { dayColumns, proposalColumns, shortDay, triggerText } from './prerequisite-columns';
import { proposalStackedColumns } from './prerequisite-stacked';

function UncertifiedDays({ view }: { view: MonthCloseView }) {
  const pref = useCalendarPreference();
  const { uncertifiedDayCount: count, uncertifiedDays } = view.prerequisites;
  const aside = (
    <ListAside>
      <CappedLabel shown={uncertifiedDays.length} total={count} />
      <NotBlockingBadge show={!view.policy.requireCertifiedDays} />
    </ListAside>
  );
  return (
    <div className="space-y-5">
      <Section framed title="Days not certified" titleAside={aside} help={daysHelp()} attributes={{ 'data-testid': 'uncertified-days' }}>
        {count === 0 && <p className="text-sm" data-testid="days-certified">{emptyListLine(view, 'days')}</p>}
        {count > 0 && uncertifiedDays.length === 0 && <SampleUnavailable total={count} />}
        {uncertifiedDays.length > 0 && <DataTable caption="Days not certified" columns={dayColumns(pref)} rows={uncertifiedDays} getRowKey={(d) => `${d.unitId}-${d.localDate}`} pager="none" maxHeight="30rem" density="compact" />}
      </Section>
      <UncoveredDays view={view} />
    </div>
  );
}

function OpenProposals({ view }: { view: MonthCloseView }) {
  const pref = useCalendarPreference();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const open = useOpenPeriodReview<OpenProposalView>();
  const { openProposals, openProposalCount } = view.prerequisites;
  const tz = view.deadlines.timezone;
  const aside = (
    <ListAside>
      <CappedLabel shown={openProposals.length} total={openProposalCount} />
      <NotBlockingBadge show={view.state !== 'locked' && !view.policy.blockOnOpenProposals} />
    </ListAside>
  );
  return (
    <Section framed title="Open change proposals" titleAside={aside} attributes={{ 'data-testid': 'open-proposals' }}>
      {openProposalCount === 0 && <p className="text-sm" data-testid="proposals-none">No change proposal is open.</p>}
      {openProposalCount > 0 && openProposals.length === 0 && <SampleUnavailable total={openProposalCount} />}
      {openProposals.length > 0 && (
        <DataTable
          caption="Open change proposals"
          columns={wide ? proposalColumns(pref, tz) : proposalStackedColumns(pref, tz)}
          rows={openProposals}
          getRowKey={(p) => p.proposalId}
          onRowClick={open}
          rowLabel={(p) => `Open the period of ${shortDay(p.localDate, pref)}, ${triggerText(p)}`}
          pager="none"
          maxHeight="30rem"
          density="compact"
        />
      )}
    </Section>
  );
}

/** The Periods, Days and Proposals tabs (page 37 rulings 16–18): server counts and capped samples, no local paging. */
export function ClosePrerequisites({ view, section }: { view: MonthCloseView; section: CloseSection }) {
  if (section === 'periods') return <ClosePeriodsTab view={view} />;
  if (section === 'days') return <UncertifiedDays view={view} />;
  if (section === 'proposals') return <OpenProposals view={view} />;
  return null;
}
