import type { ReactNode } from 'react';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { MasterDataGate } from '../components/master-data-gate';
import { MasterDataNav } from '../components/master-data-nav';
import type { RecordListLink } from '../hooks/record-save-result';

/** The sidebar entry of the four tabs (owner 14 Dec 2026): Production units, Assets, Products, Plant flow. */
export const PLANT_EQUIPMENT = 'Plant & equipment';
/** The menu section above the title (pages 43–63 C-1). */
export const CONFIGURATION = 'Configuration';

/**
 * A record page's parent link: "Plant & equipment" back to the tab as it was left, or the page the record was opened from
 * under its own name ("Plant hierarchy", "Production unit").
 */
export function recordParentOf(back: RecordListLink, list: RecordListLink): RecordListLink {
  return { to: back.to, label: back.label === list.label ? PLANT_EQUIPMENT : back.label };
}

export interface PlantEquipmentPageProps {
  /** admit the roles that write this tab's records besides the master-data administrators */
  alsoAllowed?: boolean;
  /** the tab's page actions after the tabs, e.g. "New unit" (primary) */
  actions?: ReactNode;
  /** opt-in: the tab's own read-only rule for the "Read-only" note (the units list: not a master-data writer) */
  readOnly?: boolean;
  children: ReactNode;
}

/**
 * A tab of Configuration › Plant & equipment (owner 14 Dec 2026): the eyebrow and the 18 px title, the entry's tabs top
 * right in the header followed by the tab's own actions; the cards below.
 */
export function PlantEquipmentPage({ alsoAllowed, actions, readOnly, children }: PlantEquipmentPageProps) {
  return (
    <MasterDataGate title={PLANT_EQUIPMENT} alsoAllowed={alsoAllowed} eyebrow={CONFIGURATION}>
      <Page width="wide">
        <PageHeader
          eyebrow={CONFIGURATION}
          title={PLANT_EQUIPMENT}
          breadcrumbs={false}
          actions={
            <>
              <ReadOnlyHint readOnly={readOnly} />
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

export interface PlantEquipmentRecordPageProps {
  /** the record's name, or the form's ("New unit") */
  title: string;
  /** where the parent link leads: the tab as it was left, or the page the record was opened from */
  parent: { to: string; label: string };
  /** opt-in: the browser tab's words naming the record ("HDPE Extruder 1 · Production unit") */
  tabTitle?: string;
  /** opt-in: the record's badges on the title's line */
  titleAside?: ReactNode;
  /** Edit and the record's actions, top right */
  actions?: ReactNode;
  alsoAllowed?: boolean;
  /** `default` for forms, `wide` for a record page with cards side by side */
  width?: 'default' | 'wide';
  children: ReactNode;
}

function TabTitle({ title }: { title: string }) {
  useDocumentTitle(title);
  return null;
}

/** A sub page of Plant & equipment: "Plant & equipment › <record>" with the parent clickable; actions top right. */
export function PlantEquipmentRecordPage({ title, parent, tabTitle, titleAside, actions, alsoAllowed, width = 'default', children }: PlantEquipmentRecordPageProps) {
  return (
    <MasterDataGate title={PLANT_EQUIPMENT} alsoAllowed={alsoAllowed} eyebrow={CONFIGURATION}>
      <Page width={width}>
        {tabTitle && <TabTitle title={tabTitle} />}
        <PageHeader parent={parent} title={title} titleAside={titleAside} documentTitle={!tabTitle} actions={actions} />
        {children}
      </Page>
    </MasterDataGate>
  );
}
