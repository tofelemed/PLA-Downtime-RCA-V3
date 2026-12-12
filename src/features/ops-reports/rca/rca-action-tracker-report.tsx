import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useRcaActionTracker } from '@/api/v2/queries/ops-reports';
import type { CountView, RcaActionTrackerView } from '@/api/v2/types/ops-reports';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { scopeBase, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { shareText } from '@/features/pla-analytics/model/display';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { NumberText } from '@/features/ux-kit/number-text';
import { ReportExportBar } from '../components/report-export-bar';
import { caseStatusTone, statusLabel } from '@/features/rca/model/rca-labels';
import { RCA_LIST_LINKS } from '@/features/pla-analytics/dashboard/dashboard-links';
import { cardHelpOf } from '@/features/pla-analytics/reports/report-help';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { OPS_REPORT_HELP } from '../model/ops-report-help';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

const AGE_LABELS: Readonly<Record<string, string>> = { '0-30': 'Up to 30 days', '31-60': '31–60 days', '61-90': '61–90 days', '90+': 'Over 90 days' };
const DUE_LABELS: Readonly<Record<string, string>> = { overdue: 'Overdue', due_7_days: 'Due within 7 days', later: 'Due later', no_due_date: 'No due date' };

interface CountsProps {
  title: string;
  counts: readonly CountView[];
  /** a key in words (age groups, due groups, the RCA status words) */
  labelOf?: (key: string) => string;
  /** opt-in: the key is a state, shown as its status badge (the RCA statuses, page 40 ruling 12) */
  badge?: (key: string, label: string) => ReactNode;
  /** opt-in: the list a count opens, when one exists (page 40 ruling 15) */
  linkOf?: (key: string) => string | null;
  testId: string;
}

/** One count's words: as a link to its list, as its status badge, or plain. */
function CountName({ name, keyOf, badge, linkOf }: { name: string; keyOf: string } & Pick<CountsProps, 'badge' | 'linkOf'>) {
  const to = linkOf?.(keyOf) ?? null;
  if (to) {
    return (
      <Link to={to} className="text-primary hover:underline">
        {name}
        <ExitGlyph />
      </Link>
    );
  }
  return <>{badge ? badge(keyOf, name) : name}</>;
}

function Counts({ title, counts, labelOf, badge, linkOf, testId }: CountsProps) {
  return (
    <div data-testid={testId}>
      <p className="mb-1 text-sm font-medium">{title}</p>
      <ul className="space-y-0.5 text-sm">
        {counts.map((c) => (
          <li key={c.key} className="flex justify-between gap-4">
            <span>
              <CountName name={labelOf ? labelOf(c.key) : c.key} keyOf={c.key} badge={badge} linkOf={linkOf} />
            </span>
            <NumberText value={c.count} />
          </li>
        ))}
      </ul>
    </div>
  );
}

const statusBadge = (key: string, label: string) => <StatusBadge tone={caseStatusTone(key)}>{label}</StatusBadge>;
/** Only the overdue actions have a list of their own (the actions tab, every owner, overdue). */
const dueLink = (key: string) => (key === 'overdue' ? RCA_LIST_LINKS.overdueActions : null);

function Figure({ label, children, testId, to }: { label: string; children: ReactNode; testId: string; to?: string }) {
  return (
    <div data-testid={testId}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold">{children}</p>
      {to && (
        // the count opens its RCA list (page 40 ruling 15)
        <Link to={to} className="text-sm text-primary hover:underline" aria-label={`${label}: open the list`}>
          List
          <ExitGlyph />
        </Link>
      )}
    </div>
  );
}

const ageOf = (key: string) => AGE_LABELS[key] ?? key;
const dueOf = (key: string) => DUE_LABELS[key] ?? key;

/** Nothing open and nothing closed on these dates: the report has no data (the server's counts, read as they are). */
const isEmptyTracker = (data: RcaActionTrackerView) =>
  data.openCases.total === 0 && data.openActions.total === 0 && data.closedActions.done === 0 && data.closedCases.closed === 0;

/**
 * RCA action tracker (R10, continuous-improvement lead, plant manager): the open investigations and actions by
 * age, status and due date as of now, and for the chosen dates the actions done on time and the investigations
 * closed — the follow-through of root-cause work. Claimed and realised savings: the cause portfolio. Investigation
 * words as the GLOSSARY (page 40 ruling 28); the counts open their RCA lists (ruling 15).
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
          <div className="grid gap-4 lg:grid-cols-2" data-testid="rca-action-tracker">
            <ReportCard title="Open now" help={cardHelpOf(OPS_REPORT_HELP.rcaOpen)}>
              <div className="grid grid-cols-3 gap-2">
                <Figure label="Open investigations" testId="rca-open-cases" to={RCA_LIST_LINKS.open}><NumberText value={data.openCases.total} /></Figure>
                <Figure label="Investigations past target date" testId="rca-overdue-cases" to={RCA_LIST_LINKS.overdue}><NumberText value={data.openCases.overdue} /></Figure>
                <Figure label="Open actions" testId="rca-open-actions"><NumberText value={data.openActions.total} /></Figure>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Counts title="Investigations by age" counts={data.openCases.byAge} labelOf={ageOf} testId="rca-cases-age" />
                <Counts title="Investigations by status" counts={data.openCases.byStatus} labelOf={statusLabel} badge={statusBadge} testId="rca-cases-status" />
                <Counts title="Actions by due date" counts={data.openActions.byDue} labelOf={dueOf} linkOf={dueLink} testId="rca-actions-due" />
                <Counts title="Actions by age" counts={data.openActions.byAge} labelOf={ageOf} testId="rca-actions-age" />
              </div>
            </ReportCard>
            <ReportCard title="Closed on these dates" help={cardHelpOf(OPS_REPORT_HELP.rcaClosed)}>
              <div className="grid grid-cols-2 gap-2">
                <Figure label="Actions done" testId="rca-actions-done"><NumberText value={data.closedActions.done} /></Figure>
                <Figure label="Done on time (of those with a due date)" testId="rca-on-time">
                  <LocalizedNumber text={shareText(data.closedActions.onTimeRate)} />
                </Figure>
                <Figure label="Investigations closed" testId="rca-cases-closed"><NumberText value={data.closedCases.closed} /></Figure>
                <Figure label="Mean days to close" testId="rca-days-to-close">
                  {data.closedCases.closed === 0 ? <span className="text-sm font-normal text-muted-foreground">No investigation closed on these dates</span> : <NumberText value={data.closedCases.meanDaysToClose} fractionDigits={1} />}
                </Figure>
              </div>
              <p className="text-xs text-muted-foreground">
                Late actions: <NumberText value={data.closedActions.late} /> of <NumberText value={data.closedActions.withDueDate} /> with a due date. Savings claimed and realised are in the{' '}
                <Link className={LINK_CLASS} to="/reliability/portfolio">cause portfolio</Link>.
              </p>
            </ReportCard>
          </div>
        )}
      </DataState>
    </div>
  );
}
