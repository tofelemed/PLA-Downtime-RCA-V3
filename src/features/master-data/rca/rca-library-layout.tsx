import type { ReactNode } from 'react';
import { pageNameOf } from '@/features/auth/navigation-items';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { MasterDataGate } from '../components/master-data-gate';
import { MasterDataNav } from '../components/master-data-nav';
import type { RecordListLink } from '../hooks/record-save-result';

/** The menu section above the title (pages 43–63 C-1). */
export const CONFIGURATION = 'Configuration';
/** The sidebar's name of the entry: the title of its tabs and the parent of its record pages. */
export const RCA_LIBRARY = pageNameOf('/master-data/rca/templates');

/** A record page's parent link: "RCA library", back to the tab as it was left. */
export const libraryParentOf = (back: RecordListLink): RecordListLink => ({ to: back.to, label: RCA_LIBRARY });

export interface RcaLibraryPageProps {
  /** admit the roles that read or write the library besides the master-data administrators */
  alsoAllowed?: boolean;
  /** opt-in: the tab's own read-only rule for the "Read-only" note */
  readOnly?: boolean;
  children: ReactNode;
}

/**
 * A tab of Configuration › RCA library (owner 14 Dec 2026): the eyebrow and the 18 px title, the entry's tabs top right in
 * the header; each card carries its own filters and actions.
 */
export function RcaLibraryPage({ alsoAllowed, readOnly, children }: RcaLibraryPageProps) {
  return (
    <MasterDataGate title={RCA_LIBRARY} alsoAllowed={alsoAllowed} eyebrow={CONFIGURATION}>
      <Page width="wide">
        <PageHeader
          eyebrow={CONFIGURATION}
          title={RCA_LIBRARY}
          breadcrumbs={false}
          actions={
            <>
              <ReadOnlyHint readOnly={readOnly} />
              <MasterDataNav inHeader />
            </>
          }
        />
        {children}
      </Page>
    </MasterDataGate>
  );
}

function TabTitle({ title }: { title: string }) {
  useDocumentTitle(title);
  return null;
}

export interface RcaLibraryRecordPageProps {
  /** the record's name, or the form's ("New template") */
  title: string;
  parent: RecordListLink;
  /** opt-in: the browser tab's words naming the record ("Pump failure · RCA template") */
  tabTitle?: string;
  titleAside?: ReactNode;
  /** Edit and the record's actions, top right */
  actions?: ReactNode;
  alsoAllowed?: boolean;
  children: ReactNode;
}

/** A sub page of the RCA library: "RCA library › <record>" with the parent clickable; actions top right. */
export function RcaLibraryRecordPage({ title, parent, tabTitle, titleAside, actions, alsoAllowed, children }: RcaLibraryRecordPageProps) {
  return (
    <MasterDataGate title={RCA_LIBRARY} alsoAllowed={alsoAllowed} eyebrow={CONFIGURATION}>
      <Page width="wide">
        {tabTitle && <TabTitle title={tabTitle} />}
        <PageHeader parent={parent} title={title} titleAside={titleAside} documentTitle={!tabTitle} actions={actions} />
        {children}
      </Page>
    </MasterDataGate>
  );
}
