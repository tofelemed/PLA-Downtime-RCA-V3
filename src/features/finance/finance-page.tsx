import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { useUrlParam } from '@/features/codes-admin/hooks/use-url-param';
import { DataState } from '@/features/ux-kit/data-state';
import { ENTRY_TABS_LABEL, MasterDataNav } from '@/features/master-data/components/master-data-nav';
import { sectionNameOf } from '@/features/master-data/components/master-data-sections';
import { PageFootStrip } from '@/features/ux-kit/band';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { FinanceAreaTabs } from './components/finance-area-tabs';
import { DemandStatusesTab } from './demand/demand-statuses-tab';
import { DEMAND_PATH } from './model/finance-save-results';
import { PoliciesTab } from './policies/policies-tab';

/** USD only (owner decision 9): an old `?tab=fx` link is an unknown tab and shows the policies. */
const TABS = ['policies', 'demand'] as const;
type FinanceTab = (typeof TABS)[number];

/** The foot strip of each tab but the last (page 55 ruling 2). */
const NEXT: Partial<Record<FinanceTab, { to: string; label: string }>> = {
  policies: { to: DEMAND_PATH, label: 'Demand' },
};

function FinanceScreen() {
  const [tab] = useUrlParam<FinanceTab>('tab', TABS, 'policies');
  const next = NEXT[tab];
  return (
    <Page width="wide">
      <div className="space-y-6" data-testid="finance">
        <PageHeader eyebrow="Configuration" title={sectionNameOf('/finance')} />
        <MasterDataNav label={ENTRY_TABS_LABEL} />
        <FinanceAreaTabs current={tab} />
        {tab === 'policies' && <PoliciesTab />}
        {tab === 'demand' && <DemandStatusesTab />}
        {next && <PageFootStrip next={next} testId="finance-foot" />}
      </div>
    </Page>
  );
}

/**
 * Finance administration (plan 2.6) at `/finance`: valuation policy versions with the finance approval and the demand
 * statuses (USD only, owner decision 9). The header is the eyebrow and the title; each card holds
 * its add action and its help (page 55 rulings 1–8). Every rule — roles, tenant-wide grant, separation of duties,
 * overlaps — is the server's; refusals are shown in plain language.
 */
export function FinancePage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to manage its valuation policy and demand statuses." />;
  return <FinanceScreen />;
}
