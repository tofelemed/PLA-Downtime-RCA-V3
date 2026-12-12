import { useDowntimeReport } from '@/api/v2/queries/reports';
import type { DowntimeReportView } from '@/api/v2/types/reports';
import { Link } from 'react-router-dom';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ProvisionalMark } from '@/features/ux-kit/report-look';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { NumberText } from '@/features/ux-kit/number-text';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '../components/analytics-card';
import { SnapshotStatus } from '../components/snapshot-status';
import { repeatQuery, type AnalyticsScope } from '../model/analytics-scope';
import { eventsByReasonLink } from '../model/links';
import { inSentence, LOSS_BREAKDOWN_EYEBROW, shareText } from '../model/display';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

type Group = DowntimeReportView['groups'][number];

/** What the counts cover (downtime-sme M4–M6, D2): every schedule class, micro-stops left out, periods starting in the window. */
const REPEAT_BASIS = {
  heading: 'What is counted',
  text: 'Stops of every schedule class (planned, unplanned, external, not classified) starting in periods of the window; micro-stops below the OEE policy threshold are not counted. Cumulative is the share of the stops counted. The Event Hub list a reason opens holds events overlapping the window, so its count can differ at the edges. Assets and "Not coded" have no list of their own yet.',
};

/** An empty group key: a stop without a reason is "Not coded"; a stop without an asset has "No asset recorded" (as the Dashboard says). */
const NO_KEY: Readonly<Record<string, string>> = { Reason: 'Not coded', Asset: 'No asset recorded' };

/** A coded reason opens its events (owner D11-1); assets and "Not coded" have no list of their own yet. */
function GroupCell({ group, title, link }: { group: Group; title: string; link: ((key: string) => string) | null }) {
  const label = group.label ?? (group.key ? 'Unknown' : (NO_KEY[title] ?? 'Not coded'));
  const props = { 'data-testid': 'repeat-row', 'data-key': group.key ?? '', 'data-count': group.value, 'data-periods': group.periods };
  if (link && group.key) {
    return (
      <Link to={link(group.key)} className={cn(LINK_CLASS, 'font-medium')} {...props}>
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
  return (
    <div data-testid={testId}>
      <DataTable caption={`Repeat causes by ${inSentence(title)}`} columns={columnsOf(title, link)} rows={report.groups} getRowKey={(group) => group.key ?? '-'} density="compact" />
    </div>
  );
}

/**
 * Repeat causes (AN02): stop occurrences per reason and per asset with the number of periods each one
 * recurs in — the 2.7 downtime report with `metric=frequency`, ordered by the server (Pareto).
 */
export function RepeatCausesTab({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const byReason = useDowntimeReport(repeatQuery(scope, 'reason'), env.timezone);
  const byAsset = useDowntimeReport(repeatQuery(scope, 'asset'), env.timezone);
  // one note and one badge for both cards (owner D11): both come from the same window and runs
  return (
    <div className="space-y-4">
      {/* the badge first, then the note at full width: a card header's order (UI review 3.5) */}
      <div className="space-y-2" data-testid="repeat-status">
        <ProvisionalMark when={byReason.data?.isProvisional === true || byAsset.data?.isProvisional === true} />
        <SnapshotStatus response={byReason.data} approvedOnly={scope.approvedOnly} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <AnalyticsCard title="By reason" testId="pla-repeat-reasons" query={byReason} response={byReason.data} approvedOnly={scope.approvedOnly} sharedStatus help={{ eyebrow: LOSS_BREAKDOWN_EYEBROW, title: 'About repeat causes by reason', sections: [REPEAT_BASIS] }} isEmpty={byReason.data?.data.groups.length === 0} emptyText="No stops in this window." info="Stops starting in the window; “periods” = shifts the cause recurred in. A coded reason opens its stops in the Event Hub.">
          {byReason.data && <RepeatTable report={byReason.data.data} title="Reason" testId="repeat-reasons" link={(key) => eventsByReasonLink(scope, key)} />}
        </AnalyticsCard>
        <AnalyticsCard title="By asset" testId="pla-repeat-assets" query={byAsset} response={byAsset.data} approvedOnly={scope.approvedOnly} sharedStatus help={{ eyebrow: LOSS_BREAKDOWN_EYEBROW, title: 'About repeat causes by asset', sections: [REPEAT_BASIS] }} isEmpty={byAsset.data?.data.groups.length === 0} emptyText="No stops on assets in this window." info="Allocated to the asset of the stop.">
          {byAsset.data && <RepeatTable report={byAsset.data.data} title="Asset" testId="repeat-assets" />}
        </AnalyticsCard>
      </div>
    </div>
  );
}
