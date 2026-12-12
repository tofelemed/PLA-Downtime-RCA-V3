import { PageHeader } from '@/features/ux-kit/page-layout';

/** The Dashboard's header (owner P01 D5): the sidebar names the page, so the title is for screen readers and the tab only. */
export function DashboardHeader() {
  return <PageHeader eyebrow="Overview" title="Dashboard" titleHidden />;
}
