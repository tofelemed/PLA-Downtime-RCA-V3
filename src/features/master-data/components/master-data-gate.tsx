import type { ReactNode } from 'react';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { MasterDataNav } from './master-data-nav';

export interface MasterDataGateProps {
  /** the page's title: heading and document title of the refusal page */
  title: string;
  /** admit the roles that write this page's records besides the master-data administrators */
  alsoAllowed?: boolean;
  /**
   * the menu section as the refusal's eyebrow, with no breadcrumb (UI review 9.17, page 26 ruling 20); default
   * "Configuration", the section of every master-data page without its own (pages 43–63 C-1)
   */
  eyebrow?: string;
  children: ReactNode;
}

/**
 * Master data is for SuperAdmin, OrgAdmin, TenantAdmin and master-data administrators (the menu's
 * capability); a page may also admit the roles that write its records (`alsoAllowed`, e.g. reliability
 * engineers on the work-order page). Anyone else reaching a master-data URL gets the standard "No access"
 * page with the page's own heading and document title (QA M4, same layout as `RouteCapabilityGate`), and the area's tab
 * row whenever the user may open another page of it (page 51 S2).
 */
export function MasterDataGate({ title, children, alsoAllowed = false, eyebrow = 'Configuration' }: MasterDataGateProps) {
  const { canManageMasterData } = useCapabilities();
  if (canManageMasterData || alsoAllowed) return <>{children}</>;
  return (
    <Page>
      <PageHeader eyebrow={eyebrow} title={title} breadcrumbs={false} />
      {/* the area's tab row when the reader may open another page of it (page 51 S2, X-1); nothing otherwise */}
      <MasterDataNav refusal />
      <DataState state="no-permission" detail={`Your roles in this plant do not include ${title}.`} />
    </Page>
  );
}
