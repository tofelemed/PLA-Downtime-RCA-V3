import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { EntityIcon } from '@/lib/icons';
import { reportsOfType, reportTypePath, type ReportType } from './report-catalog';

const TYPE_ICONS: Readonly<Record<string, LucideIcon>> = {
  pla: EntityIcon.lossAnalysis,
  downtime: EntityIcon.downtime,
  reliability: EntityIcon.rcaCase,
  management: EntityIcon.report,
};

/** One report type: its icon and name, its reports (each opens directly), and the button to its page. */
function ReportTypeCard({ type }: { type: ReportType }) {
  const Icon = TYPE_ICONS[type.key] ?? EntityIcon.report;
  const path = reportTypePath(type.key);
  return (
    <section aria-labelledby={`report-type-${type.key}`} data-testid={`report-type-${type.key}`} className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Icon className="h-[18px] w-[18px]" aria-hidden />
        </span>
        <h2 id={`report-type-${type.key}`} className="text-[15px] font-bold">
          {type.label}
        </h2>
      </div>
      <ul className="flex-1 space-y-1 text-[13px]">
        {reportsOfType(type).map((report) => (
          <li key={report.key}>
            <Link to={`${path}?view=${report.key}`} className="text-muted-foreground no-underline hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {report.label}
            </Link>
          </li>
        ))}
      </ul>
      <Button asChild size="sm" className="self-start">
        <Link to={path} data-testid={`open-report-type-${type.key}`}>
          Open
        </Link>
      </Button>
    </section>
  );
}

/** `/reports` (owner 13 Dec 2026): one card per report type the reader may open; each opens its own page. */
export function ReportsLanding({ types }: { types: readonly ReportType[] }) {
  return (
    <Page width="wide">
      <PageHeader eyebrow="Overview" title="Reports" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="reports-landing">
        {types.map((type) => (
          <ReportTypeCard key={type.key} type={type} />
        ))}
      </div>
    </Page>
  );
}
