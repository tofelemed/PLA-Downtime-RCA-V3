import type { To } from 'react-router-dom';
import { useReport } from '@/api/v2/queries/reports';
import type { LossValueReportView } from '@/api/v2/types/period-overview';
import { LEDGER_LABELS } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { StatusIcon } from '@/lib/icons';
import { AnalyticsCard } from '../components/analytics-card';
import { ScopePlantTotalGlyph } from '../components/scope-plant-total-note';
import { lossValueQuery, type AnalyticsScope } from '../model/analytics-scope';
import { revisionSelectionLabel } from '../model/links';
import { withValuationMark, type UnitValuationMetric } from '../model/valuation-card';
import { LossValueTable } from './loss-value-table';

/** Nothing in this view is valued (e.g. no standard cost in the policy): said by a status badge beside the title. */
const nothingValued = (data: LossValueReportView | undefined) => data !== undefined && data.total.currencies.length > 0 && data.total.currencies.every((c) => c.status === 'unvalued');

const METRIC_WORDS: Readonly<Record<UnitValuationMetric, string>> = { margin: 'contribution margin', standard_cost: 'standard cost', operational_cost: 'operational cost' };

export interface LossValueCardProps {
  scope: AnalyticsScope;
  metric?: UnitValuationMetric;
  /** default true; false where a Ledger filter already says it (PLA Loss valuation) */
  ledgerInTitle?: boolean;
  /** what an operator needs to read the values: an ⓘ, or "What it shows" in the card help on the PLA pages */
  info?: string;
  /** the card's further help parts (owner D10, Loss valuation) */
  help?: CardHelpContent;
  /** the title repeats the band: read by screen readers only (Loss valuation) */
  titleHidden?: boolean;
  /** the band's name of the view: the title and the value heading use it (Loss valuation, rulings 4 and 5) */
  viewLabel?: string;
  /** a unit row's drill (Loss valuation, ruling 11); names stay text without it */
  unitLink?: (key: string) => To | null;
}

function titleOf({ scope, viewLabel, ledgerInTitle = true }: LossValueCardProps, label: string): string {
  if (viewLabel) return `Loss value · ${viewLabel}`;
  return `Loss value · ${label}${ledgerInTitle ? ` · ${LEDGER_LABELS[scope.ledger].toLowerCase()}` : ''}`;
}

const NOT_VALUED = (
  <StatusBadge tone="warning" icon={StatusIcon.warning} data-testid="report-value-not-valued">
    Not valued
  </StatusBadge>
);

/**
 * Loss value per unit (Reports 2.6, the monthly statement, Loss valuation): one valuation view of the chosen ledger in US
 * dollars (owner decision 9: a legacy amount in another currency reads "—", nothing converted), the figure alone under "Value (USD)", a missing
 * amount "Not valued (reason)", never 0. "Provisional" means a draft period is included (ruling 9); partly valued and
 * provisional-rate amounts are flagged on their rows. Units 20 per page; the server total as the footer. Unit rows keep
 * every unit; the card's "!" says which ones the total adds (5.7b, P5 review M4; owner P01 D4).
 */
const USD_ONLY = [REPORTING_CURRENCY] as const;

export function LossValueCard(props: LossValueCardProps) {
  const { scope, metric = 'margin', info, help, titleHidden, viewLabel, unitLink } = props;
  const env = useEventHubEnv();
  const reportQuery = { ...lossValueQuery(scope), metric };
  const query = useReport<LossValueReportView>('loss-value', reportQuery, env.timezone);
  const data = query.data?.data;
  return (
    <AnalyticsCard
      title={titleOf(props, data?.label ?? METRIC_WORDS[metric])}
      testId="report-loss-value"
      query={query}
      response={withValuationMark(query.data)}
      approvedOnly={scope.approvedOnly}
      isEmpty={data?.groups.length === 0}
      emptyText="Nothing valued in these periods."
      info={info}
      help={help}
      titleHidden={titleHidden}
      note={`Valued from each period's calculation · ${revisionSelectionLabel(scope.approvedOnly).toLowerCase()}.`}
      badge={nothingValued(data) ? NOT_VALUED : undefined}
      titleAside={data?.plantTotal ? <ScopePlantTotalGlyph plantTotal={data.plantTotal} /> : undefined}
    >
      {data && <LossValueTable report={data} currencies={USD_ONLY} unitName={env.unitName} unitLink={unitLink} viewLabel={viewLabel} />}
    </AnalyticsCard>
  );
}
