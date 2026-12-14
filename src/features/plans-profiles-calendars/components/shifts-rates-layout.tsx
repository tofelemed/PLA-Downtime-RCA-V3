import type { ReactNode } from 'react';
import { pageNameOf } from '@/features/auth/navigation-items';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { ShiftsRatesTabs, type ShiftsRatesTab } from './shifts-rates-tabs';

/** The menu section above the title (pages 43–63 C-1). */
export const CONFIGURATION = 'Configuration';
/** The sidebar entry: the title of its lists and the parent of its record and form pages. */
export const SHIFTS_RATES = pageNameOf('/setup/calendars');

export interface ShiftsRatesLayoutProps {
  current: ShiftsRatesTab;
  /** the profile tabs carry the chosen unit */
  unitId?: string;
  children: ReactNode;
}

/**
 * A list of Configuration › Shifts & rates (owner 14 Dec 2026): the eyebrow and the entry's title, its tabs top right;
 * each table's own actions sit in its card head.
 */
export function ShiftsRatesLayout({ current, unitId, children }: ShiftsRatesLayoutProps) {
  return (
    <Page width="wide">
      <div data-testid="planning-page" className="space-y-4">
        <PageHeader
          eyebrow={CONFIGURATION}
          title={SHIFTS_RATES}
          breadcrumbs={false}
          actions={
            <>
              <ReadOnlyHint />
              <ShiftsRatesTabs current={current} unitId={unitId} />
            </>
          }
        />
        {children}
      </div>
    </Page>
  );
}

function TabTitle({ title }: { title: string }) {
  useDocumentTitle(title);
  return null;
}

export interface ShiftsRatesSubLayoutProps {
  /** the list the record belongs to, as it was left: the parent link "Shifts & rates" opens it */
  parentTo: string;
  /** the record or the task ("Site calendar · Version 3", "New profile") */
  title: string;
  titleAside?: ReactNode;
  /** Edit and the record's actions, top right */
  actions?: ReactNode;
  /** opt-in: the browser tab's own words for a record page */
  tabTitle?: string;
  children: ReactNode;
}

/** A record or form page of Shifts & rates: "Shifts & rates › <record>", the parent clickable; actions top right. */
export function ShiftsRatesSubLayout({ parentTo, title, titleAside, actions, tabTitle, children }: ShiftsRatesSubLayoutProps) {
  return (
    <Page>
      {tabTitle && <TabTitle title={tabTitle} />}
      <PageHeader
        parent={{ to: parentTo, label: SHIFTS_RATES }}
        title={title}
        titleAside={titleAside}
        documentTitle={!tabTitle}
        actions={
          actions ? (
            <>
              <ReadOnlyHint />
              {actions}
            </>
          ) : (
            <ReadOnlyHint />
          )
        }
      />
      {children}
    </Page>
  );
}
