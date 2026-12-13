import { useState } from 'react';
import { useLossValue } from '@/api/v2/queries/period-overview';
import type { LedgerKind } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { NoticesGlyph } from '@/features/pla-analytics/components/notices-glyph';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { usdEntries } from '@/features/ux-kit/format/money-format';
import { labelOf, VALUATION_STATUS_LABELS } from '@/features/ux-kit/labels';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useCalendarPreference } from '@/lib/dates';
import { formatMoney, valuationReasonLabel } from '../model/display';
import { valuationChoiceOf } from '../model/valuation-basis';
import { RestatedValueNote } from '../restatement/restated-value-note';
import { ValuationBasisNote } from './valuation-basis-note';
import { ValuationBreakdown } from './valuation-breakdown';

export interface LossValueCardProps {
  period: ReconciliationView;
  ledger: LedgerKind;
  approvedOnly: boolean;
  /** the period's History tab (change proposals, the restatement) */
  historyHref: string;
  /** the tab is shown: the valuation is read only then */
  active?: boolean;
}

/**
 * "Loss value" of the Accounting tab (owner P02 D2): the server's valuation of the period in US dollars (owner decision
 * 9), one status — Provisional until approved, or "Current policy view" for an approved revision read under today's
 * policy — the view's name and the breakdown on demand. A missing price is said, never a zero: "Not valued" as the
 * amount, the reasons and the unpriced quantity behind the card's one "!". Money roles only (the server redacts too;
 * operators never see it). An approved revision opens on the view frozen at approval (owner, 18 Oct 2026).
 */
export function LossValueCard({ period, ledger, approvedOnly, historyHref, active = true }: LossValueCardProps) {
  const { canViewMoney } = useCapabilities();
  const { digits } = useCalendarPreference();
  const [wantCurrent, setWantCurrent] = useState(false);
  const choice = valuationChoiceOf(period, wantCurrent);
  const query = { unitIds: [period.unitId], from: period.utcStart, to: period.utcEnd, ledger, approvedOnly, metric: choice.metric };
  const report = useLossValue(canViewMoney && active ? query : null);
  if (!canViewMoney) return null;
  const data = report.data?.data;
  const [tile] = usdEntries(data?.total.currencies ?? [], (c) => c.currency);
  const notApprovedView = choice.shown === 'current' && Boolean(period.approvedValuation);
  const unpriced = (data?.total.unvalued ?? []).filter((u) => Number(u.quantity) !== 0);
  const notices = [...(tile?.reasons ?? []).map(valuationReasonLabel), ...(tile && tile.status !== 'valued' ? [labelOf(VALUATION_STATUS_LABELS, tile.status)] : [])];
  return (
    <ReportCard
      title="Loss value"
      testId="valuation-tiles"
      splitHead
      provisional={data?.valuationStatus === 'provisional' && !notApprovedView}
      badge={notApprovedView ? <StatusBadge tone="neutral" data-testid="valuation-status" data-status="not_approved_view">Current policy view (not approved)</StatusBadge> : null}
      titleAside={<NoticesGlyph lines={notices} testId="valuation-notices" />}
    >
      <RestatedValueNote view={period} historyHref={historyHref} />
      {period.approvedValuation && <ValuationBasisNote approved={period.approvedValuation} shown={choice.shown} onShow={(shown) => setWantCurrent(shown === 'current')} historyHref={historyHref} />}
      <DataState state={dataStateOf(report)} error={report.error}>
        <div className="space-y-1" data-testid="value-tile" data-status={tile?.status ?? 'none'} data-valuation-status={data?.valuationStatus}>
          <p className="text-2xl font-semibold tabular-nums">{tile ? formatMoney(tile, digits) : 'Not valued'}</p>
          {data && <p className="text-sm text-muted-foreground">{data.label}</p>}
          {unpriced.map((u) => (
            <p key={u.uom ?? '-'} className="text-xs text-muted-foreground">
              Not priced: <Quantity value={u.quantity} uom={u.uom} />
            </p>
          ))}
        </div>
        {data?.view === 'economic_impact' && <ValuationBreakdown query={query} />}
      </DataState>
    </ReportCard>
  );
}
