import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { DataTable } from '@/features/ux-kit/data-table';
import { sharedValueOf } from '@/features/ux-kit/data-table/constant-column';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { displayCount } from '@/features/ux-kit/format/plural';
import { Section } from '@/features/ux-kit/page-layout/section';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useCalendarPreference } from '@/lib/dates';
import { UiIcon } from '@/lib/icons';
import { HeadExitLink } from '../head-exit-link';
import { emptyListLine, uncoveredCountOf } from '../model/close-blockers';
import { daysHelp, periodsHelp, proposalsHelp } from '../model/close-list-help';
import { sectionSearch, type CloseSection } from '../model/close-section';
import { UNCOVERED_DAYS_TITLE, UncoveredDays } from './no-plan-notice';
import { dayColumns, pendingColumns, proposalColumns, shiftText } from './prerequisite-columns';
import { pendingStackedColumns, proposalStackedColumns } from './prerequisite-stacked';

const useWide = () => useMediaQuery('(min-width: 640px)', true);

/** Only when the list is capped (the count is complete, the rows are not): "The first 50 of 70 are listed." */
function CappedLine({ shown, total }: { shown: number; total: number }) {
  if (shown === 0 && total > 0) return <p role="status" className="text-sm">{displayCount(total)} records reported; sample rows are unavailable.</p>;
  if (shown >= total) return null;
  return <p className="text-sm text-muted-foreground">The first {displayCount(shown)} of {displayCount(total)} are listed.</p>;
}

/** The empty line of Periods or Days, with the way to the days the close leaves out (ruling 27). */
function EmptyLine({ view, list, testId, link }: { view: MonthCloseView; list: 'periods' | 'days'; testId: string; link?: ReactNode }) {
  return (
    <p className="text-sm" data-testid={testId}>
      <span>{emptyListLine(view, list)}</span>
      {uncoveredCountOf(view) > 0 && link && <> {link}</>}
    </p>
  );
}

function PendingPeriods({ view, params }: { view: MonthCloseView; params: URLSearchParams }) {
  const pref = useCalendarPreference();
  const wide = useWide();
  const { pending, pendingCount } = view.prerequisites;
  const withShift = sharedValueOf(pending, shiftText) === undefined;
  // UI review 37.10: the card head's exit in the shared head-link look (page 36), not underlined text
  const myWork = <HeadExitLink to="/my-queue" label="My work" />;
  const daysLink = <Link to={{ search: sectionSearch(params, 'days') }} className="underline underline-offset-2">Days<ExitGlyph /></Link>;
  return (
    <Section framed title="Periods not approved" actions={myWork} help={periodsHelp()} attributes={{ 'data-testid': 'pending-periods' }}>
      {pendingCount === 0 ? <EmptyLine view={view} list="periods" testId="pending-none" link={daysLink} /> : (
        <div className="space-y-3">
          <CappedLine shown={pending.length} total={pendingCount} />
          {pending.length > 0 && <DataTable caption="Periods not approved" columns={wide ? pendingColumns(pref, withShift) : pendingStackedColumns(pref, withShift)} rows={pending} getRowKey={(p) => p.periodId} pager="none" maxHeight="30rem" />}
        </div>
      )}
    </Section>
  );
}

function UncertifiedDays({ view }: { view: MonthCloseView }) {
  const pref = useCalendarPreference();
  const { days, certifiedDays, uncertifiedDays } = view.prerequisites;
  const count = days - certifiedDays;
  const below = (
    <a href="#uncovered-days" className="underline underline-offset-2">
      {UNCOVERED_DAYS_TITLE}
      <UiIcon.inPage aria-hidden="true" className="ms-1 inline-block h-3.5 w-3.5 align-[-0.125em]" />
    </a>
  );
  return (
    <div className="space-y-5">
      <Section framed title="Days not certified" help={daysHelp()} attributes={{ 'data-testid': 'uncertified-days' }}>
        <div className="space-y-3">
          {!view.policy.requireCertifiedDays && <p className="text-sm">Certification does not block close under this policy.</p>}
          {count === 0 ? <EmptyLine view={view} list="days" testId="days-certified" link={below} /> : <>
            <CappedLine shown={uncertifiedDays.length} total={count} />
            {uncertifiedDays.length > 0 && <DataTable caption="Days not certified" columns={dayColumns(pref)} rows={uncertifiedDays} getRowKey={(d) => `${d.unitId}-${d.localDate}`} pager="none" maxHeight="30rem" />}
          </>}
        </div>
      </Section>
      <UncoveredDays view={view} />
    </div>
  );
}

function OpenProposals({ view }: { view: MonthCloseView }) {
  const pref = useCalendarPreference();
  const wide = useWide();
  const { openProposals, openProposalCount } = view.prerequisites;
  const tz = view.deadlines.timezone;
  return (
    <Section framed title="Open change proposals" help={proposalsHelp()} attributes={{ 'data-testid': 'open-proposals' }}>
      <div className="space-y-3">
        {view.state !== 'locked' && !view.policy.blockOnOpenProposals && <p className="text-sm">Open proposals do not block close under this policy.</p>}
        {openProposalCount === 0 ? <p className="text-sm" data-testid="proposals-none">No change proposal is open.</p> : <>
          <CappedLine shown={openProposals.length} total={openProposalCount} />
          {openProposals.length > 0 && <DataTable caption="Open change proposals" columns={wide ? proposalColumns(pref, tz) : proposalStackedColumns(pref, tz)} rows={openProposals} getRowKey={(p) => p.proposalId} pager="none" maxHeight="30rem" />}
        </>}
      </div>
    </Section>
  );
}

/** The Periods, Days and Proposals tabs (page 37 rulings 16–18): server counts and capped samples, no local paging. */
export function ClosePrerequisites({ view, section, params }: { view: MonthCloseView; section: CloseSection; params: URLSearchParams }) {
  if (section === 'periods') return <PendingPeriods view={view} params={params} />;
  if (section === 'days') return <UncertifiedDays view={view} />;
  if (section === 'proposals') return <OpenProposals view={view} />;
  return null;
}
