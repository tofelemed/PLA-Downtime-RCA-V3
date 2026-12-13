import type { useOeeReport } from '@/api/v2/queries/reports';
import type { OeeReportView } from '@/api/v2/types/reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { NO_COVER_TEXT } from '@/features/month-close/components/no-plan-notice';
import { useCalendarPreference } from '@/lib/dates';
import { AnalyticsCard } from '../components/analytics-card';
import { OeeGroupTable } from '../components/oee-group-table';
import { OeeKpiCards } from '../components/oee-kpi-cards';
import { ReadingsBadge } from '../components/readings-note';
import type { AnalyticsScope, OeePolicy } from '../model/analytics-scope';
import type { CardNoticeEntry } from '../model/card-notice';
import { findKpi, NO_CALCULATED_PERIOD } from '../model/display';
import { OEE_TILE_COMPONENTS, oeeMetricOf, oeeUnitLink, sharedReasonLine, singleRow } from '../model/oee-card';
import { oeeCardHelp } from '../model/oee-help';
import { TREND_POLICY_LABELS } from '../model/view-modes';

export interface OeePolicyCardProps {
  scope: AnalyticsScope;
  policy: OeePolicy;
  query: ReturnType<typeof useOeeReport>;
}

/** This page's card headings name each card's basis, so the two read apart (UI review 5.4, pla-sme invariant 9). */
const CARD_TITLES: Readonly<Record<OeePolicy, string>> = {
  operational: `${TREND_POLICY_LABELS.operational} · scheduled time`,
  reconciled: `${TREND_POLICY_LABELS.reconciled} · capacity ledger`,
};

/**
 * The card's own notices for its one "!" (owner 13 Dec 2026): the reason all four figures share (page 5 ruling 7) and, with
 * one unit in scope, that no approved plan or declared target covers it (the tiles are its row, ruling 8).
 */
function useOeeNotices(report: OeeReportView | undefined, policy: OeePolicy): CardNoticeEntry[] {
  const { digits } = useCalendarPreference();
  if (!report) return [];
  const views = OEE_TILE_COMPONENTS.map((component) => findKpi(report.total, oeeMetricOf(policy, component)));
  const shared = sharedReasonLine(views, digits);
  return [shared ? { text: shared, testId: 'oee-shared-reason' } : null, singleRow(report)?.noApprovedPlan && { text: NO_COVER_TEXT, testId: 'no-plan' }];
}

/** The four KPI cards, then the units (with one unit in scope the cards are its row, so no table). */
function OeeFigures({ report, policy, scope }: { report: OeeReportView; policy: OeePolicy; scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  return (
    <div className="space-y-3">
      <OeeKpiCards report={report} policy={policy} scope={scope} />
      {!singleRow(report) && (
        <OeeGroupTable
          report={report}
          groupTitle="Unit"
          labelOf={(key) => env.unitName(key)}
          testId={`oee-${policy}-units`}
          caption={`${TREND_POLICY_LABELS[policy]} by unit`}
          rowMarks={false}
          rowLink={oeeUnitLink(scope)}
          noteAsGlyph
        />
      )}
    </div>
  );
}

/**
 * One OEE card (page 5; owner 13 Dec 2026): the slim head — its title with its basis (and "From declared production" when a
 * declared unit is in scope) and Provisional at the start, the "?" with the formula and ONE "!" at the end — then the KPI
 * cards and the units. Operational and reconciled OEE are two cards, never mixed (pla-sme invariant 9).
 */
export function OeePolicyCard({ scope, policy, query }: OeePolicyCardProps) {
  const report = query.data?.data;
  const notices = useOeeNotices(report, policy);
  return (
    <AnalyticsCard
      oeeBasis
      splitHead
      title={CARD_TITLES[policy]}
      testId={`pla-oee-${policy}`}
      query={query}
      response={query.data}
      approvedOnly={scope.approvedOnly}
      isEmpty={report?.groups.length === 0}
      emptyText={NO_CALCULATED_PERIOD}
      help={oeeCardHelp(policy)}
      badge={policy === 'operational' ? <ReadingsBadge report={report} /> : undefined}
      notices={notices}
    >
      {report && <OeeFigures report={report} policy={policy} scope={scope} />}
    </AnalyticsCard>
  );
}
