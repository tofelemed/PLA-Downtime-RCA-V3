import { useMonthClose } from '@/api/v2/queries/month-close';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { PageFootStrip } from '@/features/ux-kit/band/page-foot-strip';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ReportLookContext } from '@/features/ux-kit/report-look';
import { formatShortDateRange, useCalendarPreference } from '@/lib/dates';
import { CloseHistory } from './components/close-history';
import { ClosePrerequisites } from './components/close-prerequisites';
import { CloseOverview } from './components/close-overview';
import { CloseSectionNav } from './components/close-section-nav';
import { MonthCloseBand } from './components/month-close-band';
import { CloseExceptions } from './exceptions/close-exceptions';
import { CLOSE_LOOK } from './model/close-look';
import { closeSearch, closeSection, nextSectionOf, type CloseSection } from './model/close-section';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/** The section's content, by `?section=` (an unknown value reads Overview without rewriting the address). */
function SectionContent({ view, section, params }: { view: MonthCloseView; section: CloseSection; params: URLSearchParams }) {
  if (section === 'overview') return <CloseOverview key={view.monthKey} view={view} params={params} />;
  if (section === 'exceptions') return <CloseExceptions view={view} />;
  if (section === 'history') return <CloseHistory view={view} />;
  return <ClosePrerequisites view={view} section={section} params={params} />;
}

function MonthCloseScreen() {
  const [params, setParams] = useLatestSearchParams();
  const pref = useCalendarPreference();
  const section = closeSection(params.get('section'));
  const query = useMonthClose(params.get('month') ?? 'current');
  const view = query.data;
  const select = (key: string) => setParams((next) => closeSearch(next, 'month', key));
  return (
    <Page width="wide">
      <ReportLookContext.Provider value={CLOSE_LOOK}>
        <div className="space-y-5" data-testid="month-close">
          <PageHeader eyebrow="Daily operations" title="Month close" />
          <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
            {view && (
              <div className="min-w-0 space-y-5">
                <MonthCloseBand view={view} section={section} onSelect={select} />
                <CloseSectionNav current={section} params={params} />
                <SectionContent view={view} section={section} params={params} />
                <PageFootStrip testId="close-foot-strip" summary={formatShortDateRange(view.firstDate, view.lastDate, pref)} next={nextSectionOf(section, params)} />
              </div>
            )}
          </DataState>
        </div>
      </ReportLookContext.Provider>
    </Page>
  );
}

/**
 * Month close (SME R1 / R4, EXPERT_REVIEW phase R-B; page 37) at `/month-close?month=YYYY-MM&section=…`: the band's
 * month, six sections as tabs, prerequisites, deadlines, sign-offs and history of the acting plant's financial month.
 * Every rule — working days, roles, separation of duties, prerequisites, coverage, the lock — is the server's.
 */
export function MonthClosePage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to close its month." />;
  return <MonthCloseScreen key={tenantId} />;
}
