import type { ReactNode } from 'react';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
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
  children: ReactNode;
}

/** Frame of every master-data page: access gate, one page header, the section links (list and sub-pages alike). */
export function MasterDataLayout({ title, description, actions, titleAside, back, alsoAllowed, eyebrow, children }: MasterDataLayoutProps) {
  return (
    <MasterDataGate title={title} alsoAllowed={alsoAllowed} eyebrow={eyebrow}>
      <Page>
        <PageHeader
          title={title}
          eyebrow={eyebrow}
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
