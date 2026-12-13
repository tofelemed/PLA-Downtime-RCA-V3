import type { ReactNode } from 'react';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageGate } from '@/features/admin/shared/page-gate';
import { MasterDataNav } from '@/features/master-data/components/master-data-nav';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';

const EYEBROW = 'Configuration';

/**
 * Frame of the pages that were the Admin panel's Plant settings tab (owner 10 Dec 2026): Plant settings and Loss
 * accounting rules. The readers of the old tab open them (administrators, plant settings writers, loss accounting
 * drafters and approvers); each card keeps its own write rule. Header: eyebrow and title, then the entry's tab row.
 */
export function ConfigurationTabPage({ title, children }: { title: string; children: ReactNode }) {
  const { canReadPlantSettings } = useCapabilities();
  return (
    <PageGate title={title} allowed={canReadPlantSettings} deniedText={`Your roles in this plant do not include ${title}.`} eyebrow={EYEBROW}>
      <Page width="wide">
        <PageHeader eyebrow={EYEBROW} title={title} breadcrumbs={false} />
        <MasterDataNav />
        <div className="space-y-4">{children}</div>
      </Page>
    </PageGate>
  );
}
