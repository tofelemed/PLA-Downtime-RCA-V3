import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { RegisterBody } from '@/features/period-register/period-register';
import { RegisterFilters } from '@/features/period-register/register-filters';
import { useRegisterScope } from '@/features/period-register/use-register-scope';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';

function PeriodRegisterScreen() {
  const scope = useRegisterScope();
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="period-register">
        <PageHeader eyebrow="Production loss analysis" title="Period accounting" actions={<RegisterFilters scope={scope} />} />
        {scope.window ? <RegisterBody scope={scope} window={scope.window} /> : <DataState state="loading" />}
      </div>
    </Page>
  );
}

/**
 * `/period-accounting` — the Period register (owner P02 D1, D12): every production period of the chosen units whose
 * window overlaps the header window, with or without a plan; its title shown under the sidebar section. Filters top
 * right; the window is the header's (or its Custom range); `?plan=` (from `/plans/:planId`) narrows it to one plan's unit
 * and window. Four KPI cards from the server's window statement, then the paged list; a row opens the period.
 */
export function PeriodAccountingPage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to account its production periods." />;
  return <PeriodRegisterScreen key={tenantId} />;
}
