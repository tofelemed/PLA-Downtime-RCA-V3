import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { PageFootStrip } from '@/features/ux-kit/band';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { nextTabOf } from '../components/tab-links';
import { ConnectionsList } from '../connections/connections-list';
import { ConsoleTabRow } from '../console/console-tab-row';
import { useConsoleTabs } from '../console/console-tabs';
import { useUrlParam } from '../hooks/use-url-param';
import { SourceMappingsTab } from '../mapping/source-mappings-tab';
import type { ConsoleTab } from '../paths';
import { QuarantineInbox } from '../quarantine/quarantine-inbox';

const TABS: readonly ConsoleTab[] = ['connections', 'quarantine', 'mappings'];

function TabBody({ tab, timezone }: { tab: ConsoleTab; timezone: string }) {
  if (tab === 'quarantine') return <QuarantineInbox timezone={timezone} />;
  if (tab === 'mappings') return <SourceMappingsTab />;
  return <ConnectionsList />;
}

/**
 * Connectivity (integration console, UX06; page 56): the eyebrow and title, the three tabs as links, each tab's band
 * and card, and the foot strip to the next tab. Each connection, quarantined item and mapping rule has its own page.
 */
export function ConsolePage() {
  const tenantId = useV2TenantId();
  const { timezone } = usePlantTimezone();
  const [tab] = useUrlParam('tab', TABS, 'connections');
  const tabs = useConsoleTabs();
  const next = nextTabOf(tabs, tab);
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
            {next && <PageFootStrip next={{ to: next.to, label: next.label }} />}
          </>
        )}
      </div>
    </Page>
  );
}
