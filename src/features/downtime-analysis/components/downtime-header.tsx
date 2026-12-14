import type { ReactNode } from 'react';
import { PageHeader } from '@/features/ux-kit/page-layout';

export interface DowntimePageHeadProps {
  /** the page's label ("Overview", "Stops & timeline" …) */
  title: string;
  /** the page's row of views, or null on a page without views */
  viewRow: ReactNode;
  /** the page's filters */
  filters: ReactNode;
  /** a page without views and at most three filters: the filters go top right in the header, no row under the title */
  filtersTopRight?: boolean;
}

/**
 * The head of the five Downtime pages (owner 13 Dec 2026, the PLA pattern): no page tabs (the sidebar lists the pages),
 * the eyebrow "Downtime analysis" (the sidebar section) and the page's label as title; the views (if any) top right and
 * ONE filter row under the title — or, on a page without views and at most three filters (Reliability, owner 14 Dec
 * 2026), the filters top right and no row. The browser tab reads "Downtime analysis · <page>".
 */
export function DowntimePageHead({ title, viewRow, filters, filtersTopRight = false }: DowntimePageHeadProps) {
  if (filtersTopRight && !viewRow) return <PageHeader eyebrow="Downtime analysis" title={title} actions={filters} />;
  return (
    <div className="space-y-2">
      <PageHeader eyebrow="Downtime analysis" title={title} actions={viewRow ?? undefined} />
      {filters}
    </div>
  );
}
