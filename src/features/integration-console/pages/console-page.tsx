import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { ConnectionsList } from '../connections/connections-list';
import { ConsoleTabRow } from '../console/console-tab-row';
import { useUrlParam } from '../hooks/use-url-param';
import type { ConsoleTab } from '../paths';
import { QuarantineInbox } from '../quarantine/quarantine-inbox';

/** `quarantine` is the tab's old name: links made before the rename still open Rejected messages. */
const TABS = ['connections', 'rejected', 'quarantine'] as const;
const tabOf = (raw: (typeof TABS)[number]): ConsoleTab => (raw === 'quarantine' ? 'rejected' : raw);

function TabBody({ tab, timezone }: { tab: ConsoleTab; timezone: string }) {
  if (tab === 'rejected') return <QuarantineInbox timezone={timezone} />;
  return <ConnectionsList />;
}

/**
 * Administration › Connectivity (owner 14 Dec 2026): the eyebrow and title, the two tabs top right in the header, then
 * the tab's one card with its filters and its own button in the card head. Each connection and rejected message has
 * its own page.
 */
export function ConsolePage() {
  const tenantId = useV2TenantId();
  const { timezone } = usePlantTimezone();
  const [raw] = useUrlParam('tab', TABS, 'connections');
  const tab = tabOf(raw);
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="integration-console">
        <PageHeader eyebrow="Administration" title="Connectivity" breadcrumbs={false} actions={tenantId ? <ConsoleTabRow current={tab} /> : undefined} />
        {!tenantId ? <DataState state="no-permission" detail="Choose a plant to manage its connections." /> : <TabBody tab={tab} timezone={timezone} />}
      </div>
    </Page>
  );
}
