import { useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { EventHubEnvProvider } from '@/features/event-hub/event-hub-env';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { PlaHeaderFilters } from '../../components/pla-header-filters';
import { ReportChrome } from '../../components/report-chrome';
import { useHeaderUnitSync } from '../../hooks/use-header-unit-sync';
import { statementParentHref } from '../../model/statement-day';
import { useReportScope } from '../../reports/use-report-scope';
import { StatementDaysCard } from '../statement-days-card';
import { useStatementPages } from './use-statement-pages';

/** The page under the plant's environment: the PLA scope (header window, drafts included), its filters, the paged table. */
function DaysScreen() {
  const location = useLocation();
  const env = useEventHubEnv();
  // the PLA pages' scope (owner P01 D2): the header window (preset or custom range) unless a link's dates override it, drafts by default
  const { scope, change, custom, clearCustom } = useReportScope(undefined, false);
  useHeaderUnitSync(scope.unitIds.length > 0, useCallback((unitIds: string[]) => change({ unitIds }), [change]));
  const { first, rows, pager, status } = useStatementPages(scope, env.timezone);
  return (
    <Page width="wide">
      <div className="space-y-5" data-testid="statement-days-page">
        <PageHeader
          parent={{ to: statementParentHref(location.search), label: 'Accounting statement' }}
          title="Per day"
          actions={<PlaHeaderFilters scope={scope} onChange={change} custom={custom} onClearCustom={clearCustom} showLedger={false} showApproved showProducts={false} />}
        />
        <ReportChrome approvedOnly={scope.approvedOnly} ownEmpty>
          <StatementDaysCard scope={scope} first={first} rows={rows} pager={pager} status={status} />
        </ReportChrome>
      </div>
    </Page>
  );
}

/**
 * `/pla-analytics/statement/days` (owner 13 Dec 2026, round 2: "All days"): every period of the statement's window,
 * paged, under the same PLA filters top right (units, dates = header window or a picked range, revision); a row opens
 * that day's accounting. The parent link returns to the statement with the same scope.
 */
export function StatementDaysPage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to analyse its production losses." />;
  return (
    <EventHubEnvProvider tenantId={tenantId}>
      <DaysScreen />
    </EventHubEnvProvider>
  );
}
