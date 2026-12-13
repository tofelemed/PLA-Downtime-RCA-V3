import type { ReactNode } from 'react';
import { PageHeader } from '@/features/ux-kit/page-layout';

/**
 * The PLA page header: the eyebrow and the title only (owner page pattern, 11 Nov 2026). The export or exit is at
 * the band's far end; on the overview the incomplete-data note and the calculation details are in the card; the
 * window is in the band and the foot strip, the time zone in the app header.
 */
export function AnalyticsHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return <PageHeader eyebrow="Production loss analysis" title={title} actions={actions} />;
}
