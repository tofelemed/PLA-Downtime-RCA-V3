import type { ReactNode } from 'react';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageGate } from '@/features/admin/shared/page-gate';
import { MasterDataNav } from '@/features/master-data/components/master-data-nav';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';

const EYEBROW = 'Configuration';

export interface ConfigurationTabPageProps {
  /** the sidebar entry's name: the page title */
  title: string;
  /** the tab's own name, for the refusal text */
  tabName: string;
  children: ReactNode;
}

/**
 * Frame of Loss accounting rules (owner 14 Dec 2026): the eyebrow and the entry's title, the entry's tabs top right in
 * the header, no row under it. The readers of the old Plant settings tab open it; each card keeps its own write rule.
 */
export function ConfigurationTabPage({ title, tabName, children }: ConfigurationTabPageProps) {
  const { canReadPlantSettings } = useCapabilities();
  return (
    <PageGate title={title} allowed={canReadPlantSettings} deniedText={`Your roles in this plant do not include ${tabName}.`} eyebrow={EYEBROW}>
      <Page width="wide">
        <PageHeader eyebrow={EYEBROW} title={title} breadcrumbs={false} actions={<MasterDataNav inHeader />} />
        {children}
      </Page>
    </PageGate>
  );
}
