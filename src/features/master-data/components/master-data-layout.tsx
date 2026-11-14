import type { ReactNode } from 'react';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { MasterDataGate } from './master-data-gate';
import { MasterDataNav } from './master-data-nav';

export interface MasterDataLayoutProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** opt-in: a small status on the title's line (e.g. a record's Active / Retired badge) */
  titleAside?: ReactNode;
  /** detail pages: link back to their list (the section links stay, the list highlighted) */
  back?: { to: string; label: string };
  /** admit the roles that write this page's records besides the master-data administrators */
  alsoAllowed?: boolean;
  /**
   * opt-in: the menu section above the title ("Asset reliability", page 26 ruling 1); the header is then the eyebrow and
   * the title, with no breadcrumb, and the refusal page carries it too
   */
  eyebrow?: string;
  /**
   * opt-in: the browser tab's own words for an object page, naming the record rather than the page ("HDPE Extruder 1 ·
   * Production unit", page 46 ruling 1; "EXT1-Main — Main drive and gearbox · Asset", page 47 ruling 1); the header
   * keeps its title and the refusal keeps the page's title
   */
  tabTitle?: string;
  children: ReactNode;
}

/** Sets the record's tab title from inside the gate, so a refused reader keeps the refusal's own title. */
function TabTitle({ title }: { title: string }) {
  useDocumentTitle(title);
  return null;
}

/** Frame of every master-data page: access gate, one page header, the section links (list and sub-pages alike). */
export function MasterDataLayout({ title, description, actions, titleAside, back, alsoAllowed, eyebrow, tabTitle, children }: MasterDataLayoutProps) {
  return (
    <MasterDataGate title={title} alsoAllowed={alsoAllowed} eyebrow={eyebrow}>
      <Page>
        {tabTitle && <TabTitle title={tabTitle} />}
        <PageHeader
          title={title}
          eyebrow={eyebrow}
          documentTitle={!tabTitle}
          breadcrumbs={eyebrow ? false : undefined}
          description={description}
          titleAside={titleAside}
          back={back}
          actions={
            <>
              <ReadOnlyHint />
              {actions}
            </>
          }
        />
        <MasterDataNav />
        {children}
      </Page>
    </MasterDataGate>
  );
}
