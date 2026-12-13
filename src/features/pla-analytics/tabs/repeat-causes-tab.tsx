import { Link, useNavigate } from 'react-router-dom';
import { useDowntimeReport } from '@/api/v2/queries/reports';
import type { DowntimeReportView } from '@/api/v2/types/reports';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { NumberText } from '@/features/ux-kit/number-text';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '../components/analytics-card';
import { repeatQuery, type AnalyticsScope } from '../model/analytics-scope';
import { eventsByReasonLink } from '../model/links';
import { inSentence, LOSS_BREAKDOWN_EYEBROW, shareText } from '../model/display';

type Group = DowntimeReportView['groups'][number];

/** The "?" (owner P01 D4): what is counted, with the micro-stop rule (downtime-sme M4–M6) and the cumulative share. */
function repeatHelp(by: string): CardHelpContent {
  return {
    eyebrow: LOSS_BREAKDOWN_EYEBROW,
    title: `About repeat causes by ${by}`,
    sections: [
      { heading: 'Counted', text: 'Stops of every schedule class starting in the window’s periods; micro-stops below the OEE policy threshold are left out.' },
      { heading: 'Formula', lines: ['Periods = periods the cause stops in', 'Cumulative = running share of the stops counted, largest first'] },
    ],
  };
}

/** An empty group key: a stop without a reason is "Not coded"; a stop without an asset has "No asset recorded" (as the Dashboard says). */
const NO_KEY: Readonly<Record<string, string>> = { Reason: 'Not coded', Asset: 'No asset recorded' };

/** The row's name in the plain table text; the link is the keyboard path, the whole row opens it (owner P01). */
const NAME_LINK_CLASS = 'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** A coded reason opens its events (owner D11-1); assets and "Not coded" have no list of their own yet. */
function GroupCell({ group, title, link }: { group: Group; title: string; link: ((key: string) => string) | null }) {
  const label = group.label ?? (group.key ? 'Unknown' : (NO_KEY[title] ?? 'Not coded'));
  const props = { 'data-testid': 'repeat-row', 'data-key': group.key ?? '', 'data-count': group.value, 'data-periods': group.periods };
  if (link && group.key) {
    return (
      <Link to={link(group.key)} className={NAME_LINK_CLASS} {...props}>
        {label}
      </Link>
    );
  }
  return <span {...props}>{label}</span>;
}

function columnsOf(title: string, link: ((key: string) => string) | null): Array<DataTableColumn<Group>> {
  return [
    { id: 'group', header: title, cell: (group) => <GroupCell group={group} title={title} link={link} /> },
    { id: 'stops', header: 'Stops', align: 'right', cell: (group) => <NumberText value={group.value} /> },
    { id: 'periods', header: 'Periods', align: 'right', cell: (group) => <NumberText value={group.periods} /> },
    { id: 'cumulative', header: 'Cumulative', align: 'right', nowrap: true, cell: (group) => <LocalizedNumber text={shareText(group.cumulativeShare)} /> },
  ];
}

function RepeatTable({ report, title, testId, link = null }: { report: DowntimeReportView; title: string; testId: string; link?: ((key: string) => string) | null }) {
  const navigate = useNavigate();
  const open = link
    ? (group: Group) => {
        if (group.key) navigate(link(group.key));
      }
    : undefined;
  return (
    <div data-testid={testId}>
      <DataTable caption={`Repeat causes by ${inSentence(title)}`} columns={columnsOf(title, link)} rows={report.groups} getRowKey={(group) => group.key ?? '-'} onRowClick={open} rowsHaveLink density="compact" />
    </div>
  );
}

/**
 * Repeat causes (AN02): stop occurrences per reason and per asset with the number of periods each one recurs in — the
 * 2.7 downtime report with `metric=frequency`, ordered by the server (Pareto). Each card carries its own "?", "!" and
 * Provisional mark in its slim head: the title and Provisional at the start, "?" and "!" at the end (owner 13 Dec 2026).
 */
export function RepeatCausesTab({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const byReason = useDowntimeReport(repeatQuery(scope, 'reason'), env.timezone);
  const byAsset = useDowntimeReport(repeatQuery(scope, 'asset'), env.timezone);
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <AnalyticsCard title="By reason" testId="pla-repeat-reasons" query={byReason} response={byReason.data} approvedOnly={scope.approvedOnly} splitHead help={repeatHelp('reason')} isEmpty={byReason.data?.data.groups.length === 0} emptyText="No stops in this window.">
        {byReason.data && <RepeatTable report={byReason.data.data} title="Reason" testId="repeat-reasons" link={(key) => eventsByReasonLink(scope, key)} />}
      </AnalyticsCard>
      <AnalyticsCard title="By asset" testId="pla-repeat-assets" query={byAsset} response={byAsset.data} approvedOnly={scope.approvedOnly} splitHead help={repeatHelp('asset')} isEmpty={byAsset.data?.data.groups.length === 0} emptyText="No stops on assets in this window.">
        {byAsset.data && <RepeatTable report={byAsset.data.data} title="Asset" testId="repeat-assets" />}
      </AnalyticsCard>
    </div>
  );
}
