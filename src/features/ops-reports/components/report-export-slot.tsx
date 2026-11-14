import { useMemo, useState, type ReactNode } from 'react';
import { ReportExportButtons } from './report-export-bar';
import { ReportExportContext, useReportExportChannel, type ReportExportSpec } from './report-export-channel';

/** Reports (page 40 ruling 17): holds the shown report's export so the band can draw it. */
export function ReportExportProvider({ children }: { children: ReactNode }) {
  const [spec, publish] = useState<ReportExportSpec | null>(null);
  const channel = useMemo(() => ({ spec, publish }), [spec]);
  return <ReportExportContext.Provider value={channel}>{children}</ReportExportContext.Provider>;
}

/** The band's far end: the shown report's export (PDF and Excel, the job state and Download); nothing for a report without one. */
export function ReportExportSlot() {
  const spec = useReportExportChannel()?.spec;
  if (!spec) return null;
  return <ReportExportButtons key={spec.kind} {...spec} />;
}
