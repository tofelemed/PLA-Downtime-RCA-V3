import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { ConnectionsList } from '../connections/connections-list';
import { ConsoleTabRow } from '../console/console-tab-row';
import { useUrlParam } from '../hooks/use-url-param';
import type { ConsoleTab } from '../paths';
import { QuarantineInbox } from '../quarantine/quarantine-inbox';

const TABS: readonly ConsoleTab[] = ['connections', 'quarantine'];

function TabBody({ tab, timezone }: { tab: ConsoleTab; timezone: string }) {
  if (tab === 'quarantine') return <QuarantineInbox timezone={timezone} />;
  return <ConnectionsList />;
}

/**
 * Connectivity (integration console, UX06; page 56): the eyebrow and title, the two tabs as links, each tab's band
 * and card. Each connection and quarantined item has its own page.
 */
export function ConsolePage() {
  const tenantId = useV2TenantId();
  const { timezone } = usePlantTimezone();
  const [tab] = useUrlParam('tab', TABS, 'connections');
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="integration-console">
        <PageHeader eyebrow="Integration" title="Connectivity" breadcrumbs={false} />
        {!tenantId ? (
          <DataState state="no-permission" detail="Choose a plant (tenant) to manage its integrations." />
        ) : (
          <>
            <ConsoleTabRow current={tab} />
            <TabBody tab={tab} timezone={timezone} />
          </>
        )}
      </div>
    </Page>
  );
}
