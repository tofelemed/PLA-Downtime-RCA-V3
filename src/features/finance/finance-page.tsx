import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { useUrlParam } from '@/features/codes-admin/hooks/use-url-param';
import { DataState } from '@/features/ux-kit/data-state';
import { MasterDataNav } from '@/features/master-data/components/master-data-nav';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { DemandStatusesTab } from './demand/demand-statuses-tab';
import { VALUATION_ENTRY_TITLE } from './model/valuation-entry';
import { PoliciesTab } from './policies/policies-tab';

/** USD only (owner decision 9): an old `?tab=fx` link is an unknown tab and shows the policies. */
const TABS = ['policies', 'demand'] as const;
type FinanceTab = (typeof TABS)[number];

function FinanceScreen() {
  const [tab] = useUrlParam<FinanceTab>('tab', TABS, 'policies');
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="finance">
        <PageHeader eyebrow="Configuration" title={VALUATION_ENTRY_TITLE} breadcrumbs={false} actions={<MasterDataNav inHeader />} />
        {tab === 'policies' && <PoliciesTab />}
        {tab === 'demand' && <DemandStatusesTab />}
      </div>
    </Page>
  );
}

/**
 * Configuration › Loss accounting & valuation, the Valuation policy and Demand tabs (`/finance`, `?tab=demand`; owner
 * 14 Dec 2026): the eyebrow and the entry's title, the entry's tabs top right (Loss accounting rules · Valuation policy ·
 * Demand), then the tab's one card with its add action in the card head. USD only (owner decision 9). Every rule —
 * roles, tenant-wide grant, separation of duties, overlaps — is the server's; refusals are shown in plain language.
 */
export function FinancePage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to manage its valuation policy and demand statuses." />;
  return <FinanceScreen />;
}
