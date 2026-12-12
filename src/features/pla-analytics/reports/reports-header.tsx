import { ReportExportSlot } from '@/features/ops-reports/components/report-export-slot';
import { PageHeader } from '@/features/ux-kit/page-layout';
import type { ReportType } from './report-catalog';

/**
 * A report type page's header (owner 13 Dec 2026): "Reports" as the parent link, the type as the title, and the shown
 * report's PDF and Excel export at the top right.
 */
export function ReportsHeader({ type }: { type: ReportType }) {
  return <PageHeader parent={{ to: '/reports', label: 'Reports' }} title={type.label} actions={<ReportExportSlot />} />;
}
