import type { ReactNode } from 'react';
import { pageNameOf } from '@/features/auth/navigation-items';
import { MasterDataGate } from '@/features/master-data/components/master-data-gate';
import { MasterDataNav } from '@/features/master-data/components/master-data-nav';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';

/** The menu section of the Configuration pages (pages 43–63 C-1). */
const CODES_EYEBROW = 'Configuration';
/** The sidebar's name of the entry: the title of its lists and the parent of its record pages. */
const CODES_TITLE = pageNameOf('/master-data/codes-rules');

/** Sets the record's tab title from inside the gate, so a refused reader keeps the refusal's own title. */
function TabTitle({ title }: { title: string }) {
  useDocumentTitle(title);
  return null;
}

export interface CodesLayoutProps {
  /** the tab's add action(s), after the tabs at the top right */
  actions?: ReactNode;
  /** admit the roles that read or write these records besides the master-data administrators */
  alsoAllowed?: boolean;
  children: ReactNode;
}

/**
 * A list tab of Configuration › Codes & failures (owner 14 Dec 2026): the eyebrow and the entry's title, the tabs
 * (Code libraries · Rules · Failure dictionary) and the tab's add action at the top right.
 */
export function CodesLayout({ actions, alsoAllowed, children }: CodesLayoutProps) {
  return (
    <MasterDataGate title={CODES_TITLE} alsoAllowed={alsoAllowed} eyebrow={CODES_EYEBROW}>
      <Page>
        <PageHeader
          eyebrow={CODES_EYEBROW}
          title={CODES_TITLE}
          breadcrumbs={false}
          actions={
            <>
              <ReadOnlyHint />
              <MasterDataNav inHeader />
              {actions}
            </>
          }
        />
        {children}
      </Page>
    </MasterDataGate>
  );
}

export interface CodesSubLayoutProps {
  /** the list the record belongs to: the parent link "Codes & failures" opens it */
  parentTo: string;
  /** the record or the task ("Mechanical · MECH", "New rule") */
  title: string;
  titleAside?: ReactNode;
  /** views and actions, top right */
  actions?: ReactNode;
  /** the browser tab's own words for a record page */
  tabTitle?: string;
  alsoAllowed?: boolean;
  children: ReactNode;
}

/** A record or form page of Codes & failures: "Codes & failures › <record>", the parent clickable; views and actions top right. */
export function CodesSubLayout({ parentTo, title, titleAside, actions, tabTitle, alsoAllowed, children }: CodesSubLayoutProps) {
  return (
    <MasterDataGate title={title} alsoAllowed={alsoAllowed} eyebrow={CODES_EYEBROW}>
      <Page>
        {tabTitle && <TabTitle title={tabTitle} />}
        <PageHeader
          parent={{ to: parentTo, label: CODES_TITLE }}
          title={title}
          titleAside={titleAside}
          documentTitle={!tabTitle}
          actions={
            <>
              <ReadOnlyHint />
              {actions}
            </>
          }
        />
        {children}
      </Page>
    </MasterDataGate>
  );
}
