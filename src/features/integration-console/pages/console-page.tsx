import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { PageFootStrip } from '@/features/ux-kit/band';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { nextTabOf } from '../components/tab-links';
import { ConnectionsList } from '../connections/connections-list';
import { ConsoleTabRow } from '../console/console-tab-row';
import { CONSOLE_TABS } from '../console/console-tabs';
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
 * Connectivity (integration console, UX06; page 56): the eyebrow and title, the two tabs as links, each tab's band
 * and card, and the foot strip to the next tab. Each connection and rejected message has its own page.
 */
export function ConsolePage() {
  const tenantId = useV2TenantId();
  const { timezone } = usePlantTimezone();
  const [raw] = useUrlParam('tab', TABS, 'connections');
  const tab = tabOf(raw);
  const next = nextTabOf(CONSOLE_TABS, tab);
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
