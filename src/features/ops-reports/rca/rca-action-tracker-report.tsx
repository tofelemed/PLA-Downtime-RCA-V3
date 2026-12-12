import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useRcaActionTracker } from '@/api/v2/queries/ops-reports';
import type { CountView, RcaActionTrackerView } from '@/api/v2/types/ops-reports';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { scopeBase, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { NumberText } from '@/features/ux-kit/number-text';
import { ReportExportBar } from '../components/report-export-bar';
import { caseStatusTone, statusLabel } from '@/features/rca/model/rca-labels';
import { RCA_LIST_LINKS } from '@/features/pla-analytics/dashboard/dashboard-links';
import { CardLink } from '@/features/pla-analytics/dashboard/card-link';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { cn } from '@/lib/utils';
import { RcaTrackerKpis } from './rca-tracker-kpis';

const AGE_LABELS: Readonly<Record<string, string>> = { '0-30': 'Up to 30 days', '31-60': '31–60 days', '61-90': '61–90 days', '90+': 'Over 90 days' };
const DUE_LABELS: Readonly<Record<string, string>> = { overdue: 'Overdue', due_7_days: 'Due within 7 days', later: 'Due later', no_due_date: 'No due date' };

interface CountsProps {
  title: string;
  counts: readonly CountView[];
  /** a key in words (age groups, due groups, the RCA status words) */
  labelOf?: (key: string) => string;
  /** opt-in: the key is a state, shown as its status badge (the RCA statuses, page 40 ruling 12) */
  badge?: (key: string, label: string) => ReactNode;
  /** opt-in: the list a count opens, when one exists (page 40 ruling 15): the whole row opens it */
  linkOf?: (key: string) => string | null;
  testId: string;
}

/** One count's words: as its status badge, or plain. */
function CountName({ name, keyOf, badge }: { name: string; keyOf: string } & Pick<CountsProps, 'badge'>) {
  return <>{badge ? badge(keyOf, name) : name}</>;
}

const ROW_CLASS = 'flex justify-between gap-4 rounded px-1 py-0.5';

/** One count; a count with a list of its own opens it across the whole row (owner P01: pointer, hover tint, no underline). */
function CountRow({ count, name, to, badge }: { count: CountView; name: string; to: string | null } & Pick<CountsProps, 'badge'>) {
  const content = (
    <>
      <span>
        <CountName name={name} keyOf={count.key} badge={badge} />
      </span>
      <NumberText value={count.count} />
    </>
  );
  return (
    <li>
      {to ? (
        <Link to={to} className={cn(ROW_CLASS, 'text-foreground no-underline hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')}>
          {content}
        </Link>
      ) : (
        <span className={ROW_CLASS}>{content}</span>
      )}
    </li>
  );
}

function Counts({ title, counts, labelOf, badge, linkOf, testId }: CountsProps) {
  return (
    <div data-testid={testId}>
      <p className="mb-1 text-sm font-medium">{title}</p>
      <ul className="space-y-0.5 text-sm">
        {counts.map((c) => (
          <CountRow key={c.key} count={c} name={labelOf ? labelOf(c.key) : c.key} to={linkOf?.(c.key) ?? null} badge={badge} />
        ))}
      </ul>
    </div>
  );
}

const statusBadge = (key: string, label: string) => <StatusBadge tone={caseStatusTone(key)}>{label}</StatusBadge>;
/** Only the overdue actions have a list of their own (the actions tab, every owner, overdue). */
const dueLink = (key: string) => (key === 'overdue' ? RCA_LIST_LINKS.overdueActions : null);

const ageOf = (key: string) => AGE_LABELS[key] ?? key;
const dueOf = (key: string) => DUE_LABELS[key] ?? key;

/** Nothing open and nothing closed on these dates: the report has no data (the server's counts, read as they are). */
const isEmptyTracker = (data: RcaActionTrackerView) =>
  data.openCases.total === 0 && data.openActions.total === 0 && data.closedActions.done === 0 && data.closedCases.closed === 0;

/** The open investigations and actions by age, status and due date, as of now; the savings are in the cause portfolio. */
function OpenCountsCard({ data }: { data: RcaActionTrackerView }) {
  return (
    <ReportCard title="Open investigations and actions" testId="rca-open-counts" actions={<CardLink to="/reliability/portfolio" label="Cause portfolio" testId="rca-portfolio-link" />}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Counts title="Investigations by age" counts={data.openCases.byAge} labelOf={ageOf} testId="rca-cases-age" />
        <Counts title="Investigations by status" counts={data.openCases.byStatus} labelOf={statusLabel} badge={statusBadge} testId="rca-cases-status" />
        <Counts title="Actions by due date" counts={data.openActions.byDue} labelOf={dueOf} linkOf={dueLink} testId="rca-actions-due" />
        <Counts title="Actions by age" counts={data.openActions.byAge} labelOf={ageOf} testId="rca-actions-age" />
      </div>
    </ReportCard>
  );
}

/**
 * RCA action tracker (R10, continuous-improvement lead, plant manager): the open investigations and actions as of now
 * and, for the chosen dates, the actions done on time and the investigations closed, as KPI cards (owner P01), then the
 * open pipeline by age, status and due date. Investigation words as the GLOSSARY (page 40 ruling 28); the counts that
 * have a list open it (ruling 15).
 */
export function RcaActionTrackerReport({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useRcaActionTracker(scopeBase(scope), env.timezone);
  const data = query.data;
  return (
    <div className="space-y-4">
      <ReportExportBar kind="rca" query={scopeBase(scope)} timezone={env.timezone} />
      <DataState state={dataStateOf(query, { isEmpty: data !== undefined && isEmptyTracker(data) })} error={query.error} onRetry={() => void query.refetch()} detail="No open investigations or actions, and none closed on these dates.">
        {data && (
          <div className="space-y-4" data-testid="rca-action-tracker">
            <RcaTrackerKpis data={data} />
            <OpenCountsCard data={data} />
          </div>
        )}
      </DataState>
    </div>
  );
}
