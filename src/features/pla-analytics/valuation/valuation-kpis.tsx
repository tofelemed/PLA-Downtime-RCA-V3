import type { LossValueReportView } from '@/api/v2/types/period-overview';
import { KpiCard, KpiCardGrid } from '@/features/ux-kit/kpi-card';
import { REPORTING_CURRENCY, USD_DIGITS } from '@/features/ux-kit/format/money-format';
import { DurationText } from '@/features/ux-kit/duration-text';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { EntityIcon, StatusIcon } from '@/lib/icons';
import type { AnalyticsScope } from '../model/analytics-scope';
import { approvedPeriodsLink, notValuedText, periodsLink, totalLink, unvaluedEntries, VALUATION_KPI_CAPTIONS as CAPTIONS } from '../model/valuation-page';

export interface ValuationKpisProps {
  report: LossValueReportView;
  scope: AnalyticsScope;
  /** the first card's name: "Loss value", or "Economic impact" on the economic view */
  totalLabel: string;
  /** the view prices hours (operational cost): the unvalued figure is lost time, not quantity */
  byTime?: boolean;
}

/** The server total in whole US dollars, or "Not valued" with its reason on hover (pla-sme §3.7: never 0). */
function TotalKpi({ report, scope, totalLabel }: ValuationKpisProps) {
  const usd = report.total.currencies.find((entry) => entry.currency === REPORTING_CURRENCY) ?? null;
  const notValued = notValuedText(usd);
  const value = notValued ? 'Not valued' : usd?.amount ? <Quantity value={usd.amount} uom={REPORTING_CURRENCY} fractionDigits={USD_DIGITS} /> : null;
  return (
    <KpiCard
      label={totalLabel}
      value={value}
      to={totalLink(scope)}
      icon={EntityIcon.cost}
      iconTone="danger"
      caption={notValued ? `${notValued}. ${CAPTIONS.total}` : CAPTIONS.total}
      testId="valuation-kpi-total"
    />
  );
}

/** The total's loss with no price: lost time on the operational cost view, else quantity per unit of measure (never mixed). */
function UnvaluedKpi({ report, byTime }: Pick<ValuationKpisProps, 'report' | 'byTime'>) {
  const entries = unvaluedEntries(report.total, byTime ? 'seconds' : 'quantity');
  const value = entries.length === 0 ? null : entries.map((entry, index) => (
    <span key={entry.uom ?? '-'}>
      {index > 0 && ' · '}
      {byTime ? <DurationText seconds={entry.seconds} /> : <Quantity value={entry.quantity} uom={entry.uom} />}
    </span>
  ));
  return <KpiCard label="Unvalued loss" value={value} icon={StatusIcon.warning} iconTone="warning" caption={byTime ? CAPTIONS.unvaluedTime : CAPTIONS.unvalued} testId="valuation-kpi-unvalued" />;
}

/**
 * The Loss valuation KPI row (owner P01: label, icon and value; the meaning on hover; the whole card opens the rows behind
 * it): the server total in the view, the quantity left unvalued, and the server's period counts — the periods in the
 * window and the approved ones, whose values are frozen at approval. A figure with no list of its own is a static card.
 */
export function ValuationKpis({ report, scope, totalLabel, byTime }: ValuationKpisProps) {
  const { number } = useNumberFormat();
  return (
    <KpiCardGrid columns={4} testId="valuation-kpis">
      <TotalKpi report={report} scope={scope} totalLabel={totalLabel} />
      <UnvaluedKpi report={report} byTime={byTime} />
      <KpiCard label="Periods" value={number(report.periods)} to={periodsLink(scope)} icon={EntityIcon.periodAccounting} caption={CAPTIONS.periods} testId="valuation-kpi-periods" />
      <KpiCard
        label="Approved periods"
        value={number(report.approvedPeriods)}
        to={report.approvedPeriods > 0 ? approvedPeriodsLink(scope) : undefined}
        icon={EntityIcon.approvals}
        iconTone="info"
        caption={CAPTIONS.approved}
        testId="valuation-kpi-approved"
      />
    </KpiCardGrid>
  );
}
