import { PageHeader } from '@/features/ux-kit/page-layout';

/**
 * The header of the five Downtime pages (page 13 ruling 1, owner page pattern): the eyebrow "Downtime analysis" and
 * the page's tab label as title; the browser tab reads "Downtime analysis · <page>". Status and export live on the
 * page's first snapshot card and at the band's far end.
 */
export function DowntimeHeader({ title }: { title: string }) {
  return <PageHeader eyebrow="Downtime analysis" title={title} />;
}
