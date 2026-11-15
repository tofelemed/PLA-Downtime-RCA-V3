import type { useOeeReport } from '@/api/v2/queries/reports';
import type { OeeReportView } from '@/api/v2/types/reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { NO_COVER_TEXT, NoPlanLink } from '@/features/month-close/components/no-plan-notice';
import { useCalendarPreference } from '@/lib/dates';
import { AnalyticsCard } from '../components/analytics-card';
import { OeeGroupTable } from '../components/oee-group-table';
import { OeeTile } from '../components/oee-tile';
import type { AnalyticsScope, OeePolicy } from '../model/analytics-scope';
import { findKpi, NO_CALCULATED_PERIOD, OEE_METRIC_LABELS } from '../model/display';
import { OEE_TILE_COMPONENTS, oeeMetricOf, oeeTileDrills, oeeUnitLink, sharedReasonLine, singleRow } from '../model/oee-card';
import { oeeCardHelp } from '../model/oee-help';
import { TREND_POLICY_LABELS } from '../model/view-modes';

export interface OeePolicyCardProps {
  scope: AnalyticsScope;
  policy: OeePolicy;
  query: ReturnType<typeof useOeeReport>;
}

interface FiguresProps {
  report: OeeReportView;
  policy: OeePolicy;
  scope: AnalyticsScope;
}

/** The four tiles with their drills, the reason they share said once, then the units — or, with one unit, its no-plan note. */
function OeeFigures({ report, policy, scope }: FiguresProps) {
  const env = useEventHubEnv();
  const { digits } = useCalendarPreference();
  const views = OEE_TILE_COMPONENTS.map((component) => findKpi(report.total, oeeMetricOf(policy, component)));
  const shared = sharedReasonLine(views, digits);
  const drills = oeeTileDrills(scope);
  const single = singleRow(report);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {OEE_TILE_COMPONENTS.map((component, index) => (
          <OeeTile key={component} title={OEE_METRIC_LABELS[component]} view={views[index]} testId={`oee-${policy}-${component}`} drill={drills[component]} showReason={shared === null} />
        ))}
      </div>
      {shared && (
        <p className="text-sm text-muted-foreground" data-testid="oee-shared-reason">
          {shared}
        </p>
      )}
      {single ? (
        single.noApprovedPlan && (
          <p>
            <NoPlanLink text={NO_COVER_TEXT} />
          </p>
        )
      ) : (
        <OeeGroupTable report={report} groupTitle="Unit" labelOf={(key) => env.unitName(key)} testId={`oee-${policy}-units`} caption={`${TREND_POLICY_LABELS[policy]} by unit`} rowMarks={false} rowLink={oeeUnitLink(scope)} />
      )}
    </div>
  );
}

/** This page's card headings name each card's basis, so the two read apart (UI review 5.4); not the shared policy labels. */
const CARD_TITLES: Readonly<Record<OeePolicy, string>> = {
  operational: `${TREND_POLICY_LABELS.operational} · scheduled time`,
  reconciled: `${TREND_POLICY_LABELS.reconciled} · capacity ledger`,
};

/**
 * One OEE card (page 5): its title, one help button (owner D10) and its own Provisional badge (ruling 4); the
 * incomplete note is the page's, said once above both cards (ruling 3). A window with no calculated period says so
 * once (ruling 9); one unit in scope shows no table, the tiles are its row (ruling 8).
 */
export function OeePolicyCard({ scope, policy, query }: OeePolicyCardProps) {
  const { digits } = useCalendarPreference();
  const report = query.data?.data;
  const { info, help } = oeeCardHelp(policy, report?.total, { approvedOnly: scope.approvedOnly, digits });
  return (
    <AnalyticsCard
      oeeBasis
      title={CARD_TITLES[policy]}
      testId={`pla-oee-${policy}`}
      query={query}
      response={query.data}
      approvedOnly={scope.approvedOnly}
      isEmpty={report?.groups.length === 0}
      emptyText={NO_CALCULATED_PERIOD}
      info={info}
      help={help}
      sharedNote
    >
      {report && <OeeFigures report={report} policy={policy} scope={scope} />}
    </AnalyticsCard>
  );
}
