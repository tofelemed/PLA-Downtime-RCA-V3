import { createContext, useContext } from 'react';
import type { ReportExportFormat } from '@/api/v2/queries/report-exports';

/** What a report exports: its view key, its query as its GET takes it, the formats and the plant zone. */
export interface ReportExportSpec {
  kind: string;
  query: object | null;
  formats?: readonly ReportExportFormat[];
  timezone: string;
}

export interface ReportExportChannel {
  spec: ReportExportSpec | null;
  publish: (spec: ReportExportSpec | null) => void;
}

/** Reports (page 40 ruling 17): the shown report publishes its export here; the band's far end draws it. */
export const ReportExportContext = createContext<ReportExportChannel | null>(null);

/** The channel of the page's export, or null outside Reports (a report then draws its export in its body). */
export const useReportExportChannel = () => useContext(ReportExportContext);
