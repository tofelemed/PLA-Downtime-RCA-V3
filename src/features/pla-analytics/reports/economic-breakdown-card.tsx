import type { To } from 'react-router-dom';
import { useReport } from '@/api/v2/queries/reports';
import type { LossValueReportView } from '@/api/v2/types/period-overview';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { LEDGER_LABELS } from '@/features/ux-kit/labels';
import { EconomicBreakdownTable } from '@/features/valuation-breakdown/economic-breakdown-table';
import { AnalyticsCard } from '../components/analytics-card';
import { lossValueComponentsQuery, type AnalyticsScope } from '../model/analytics-scope';
import { revisionSelectionLabel } from '../model/links';
import { withValuationMark } from '../model/valuation-card';

const NOT_BROKEN_DOWN = 'Values from before the breakdown are listed as not broken down.';

export interface EconomicBreakdownCardProps {
  scope: AnalyticsScope;
  /** default true: false where a Ledger filter already says it (PLA Loss valuation) */
  ledgerInTitle?: boolean;
  /** what it shows, for hosts outside the report look (the report look has no definitions; its "?" holds the rule) */
  info?: string;
  /** the card's further help parts (owner D10, Loss valuation) */
  help?: CardHelpContent;
  /** the title repeats the band: read by screen readers only (Loss valuation, ruling 4) */
  titleHidden?: boolean;
  /** the view named beside the currency in the value heading (Loss valuation, ruling 5) */
  viewLabel?: string;
  /** where a part leads (Loss valuation, ruling 12); parts stay text without it */
  componentLink?: (key: string) => To | null;
}

/**
 * VA-04 (Reports, the monthly statement, Loss valuation): the economic view of the scope by component (lost contribution,
 * scrap cost, salvage, disposal, downgrade difference, rework cost, yield loss, displaced output) as the server summed it,
 * in US dollars, with the server's economic-impact total as the footer (ruling 13). "Provisional" means a draft period is
 * included (ruling 9).
 */
export function EconomicBreakdownCard({ scope, ledgerInTitle = true, info, help, titleHidden, viewLabel, componentLink }: EconomicBreakdownCardProps) {
  const env = useEventHubEnv();
  const query = useReport<LossValueReportView>('loss-value', lossValueComponentsQuery(scope), env.timezone);
  const data = query.data?.data;
  const components = data?.components ?? [];
  return (
    <AnalyticsCard
      title={`Economic impact by component${ledgerInTitle ? ` · ${LEDGER_LABELS[scope.ledger].toLowerCase()}` : ''}`}
      testId="report-economic-breakdown"
      query={query}
      response={withValuationMark(query.data)}
      approvedOnly={scope.approvedOnly}
      isEmpty={components.length === 0}
      emptyText="No economic value in these periods."
      note={`${revisionSelectionLabel(scope.approvedOnly)}. ${NOT_BROKEN_DOWN}`}
      info={info}
      help={help}
      titleHidden={titleHidden}
    >
      <EconomicBreakdownTable components={components} caption="Economic impact by component" total={data?.total} rowLink={componentLink} viewLabel={viewLabel} />
    </AnalyticsCard>
  );
}
