import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLossValue } from '@/api/v2/queries/period-overview';
import type { LedgerKind } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { DisplayCurrencyToggle } from '@/features/display-currency/display-currency-toggle';
import { entriesInCurrency } from '@/features/display-currency/money-format';
import { useDisplayCurrency } from '@/features/display-currency/use-display-currency';
import { CardHelp } from '@/features/ux-kit/card-help';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { labelOf, VALUATION_STATUS_LABELS } from '@/features/ux-kit/labels';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, type StatusTone } from '@/features/ux-kit/status-tone';
import { useCalendarPreference } from '@/lib/dates';
import { formatMoney, valuationReasonLabel } from '../model/display';
import { valueHelp } from '../model/review-card-help';
import { valuationChoiceOf } from '../model/valuation-basis';
import { RestatedValueNote } from '../restatement/restated-value-note';
import { ValuationBasisNote } from './valuation-basis-note';
import { ValuationBreakdown } from './valuation-breakdown';

const STATUS_LOOK: Readonly<Record<'approved' | 'provisional' | 'not_approved_view', { tone: StatusTone; text: string }>> = {
  approved: { tone: 'success', text: 'Approved, reconciled value' },
  provisional: { tone: 'warning', text: 'Provisional value' },
  not_approved_view: { tone: 'neutral', text: 'Current policy view (not approved)' },
};

/**
 * Approved or provisional figures; an approved revision shown under the current policy view is neither. Tone, glyph
 * and word, the card's one marker (page 10 ruling 22; invariant 3).
 */
function ValuationStatusBadge({ status, notApprovedView }: { status: 'approved' | 'provisional'; notApprovedView: boolean }) {
  const key = notApprovedView ? 'not_approved_view' : status;
  const look = STATUS_LOOK[key];
  return (
    <StatusBadge tone={look.tone} icon={toneIcon(look.tone)} data-testid="valuation-status" data-status={key}>
      {look.text}
    </StatusBadge>
  );
}

export interface ValuationTilesProps {
  period: ReconciliationView;
  ledger: LedgerKind;
  approvedOnly: boolean;
  /** the period's History & exports section (change proposals) */
  historyHref: string;
  /** the period's Review & close section (the restatement); absent = no restatement note */
  reviewHref?: string;
}

/**
 * Loss value of the period from the 2.6 valuation (replaces the flat `lossValuePerUnit`): the tile of the
 * user's display currency (USD by default, IRR on request; the server reports both) with its status and
 * reasons — an unapproved policy or a missing FX rate is shown, never a zero; unpriced quantities are listed
 * with their unit. An approved revision opens on the view frozen at its approval (owner, 18 Oct 2026). One status
 * badge says approved or provisional; what that means is in the card's help, with the tile title only when tiles of
 * two currencies show (page 10 ruling 22).
 */
export function ValuationTiles({ period, ledger, approvedOnly, historyHref, reviewHref }: ValuationTilesProps) {
  const [wantCurrent, setWantCurrent] = useState(false);
  const choice = valuationChoiceOf(period, wantCurrent);
  const query = { unitIds: [period.unitId], from: period.utcStart, to: period.utcEnd, ledger, approvedOnly, metric: choice.metric };
  const report = useLossValue(query);
  const data = report.data?.data;
  const state = dataStateOf(report);
  const { currency } = useDisplayCurrency();
  const { digits } = useCalendarPreference();
  const tiles = entriesInCurrency(data?.total.currencies ?? [], (c) => c.currency, currency);
  const title = `Loss value${data ? ` · ${data.label}` : ''}`;
  return (
    <section className="space-y-2" data-testid="valuation-tiles">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{title}</h3>
        <span className="flex items-center gap-2">
          <DisplayCurrencyToggle />
          <CardHelp cardTitle={title} content={valueHelp()} />
        </span>
      </div>
      {reviewHref && <RestatedValueNote view={period} reviewHref={reviewHref} />}
      {period.approvedValuation && (
        <ValuationBasisNote approved={period.approvedValuation} shown={choice.shown} onShow={(shown) => setWantCurrent(shown === 'current')} historyHref={historyHref} />
      )}
      <DataState state={state} error={report.error}>
        <div className="grid gap-2 sm:grid-cols-2">
          {tiles.map((c) => (
            <Card key={c.currency} data-testid="value-tile" data-currency={c.currency} data-status={c.status}>
              {tiles.length > 1 && (
                <CardHeader className="pb-1">
                  <CardTitle className="text-sm">{c.currency}</CardTitle>
                </CardHeader>
              )}
              <CardContent className={tiles.length > 1 ? 'space-y-1 text-sm' : 'space-y-1 pt-4 text-sm'}>
                <p className="text-lg font-semibold">{formatMoney(c, digits)}</p>
                <Badge variant={c.status === 'valued' ? 'default' : 'secondary'}>{labelOf(VALUATION_STATUS_LABELS, c.status)}</Badge>
                {c.reasons.map((r) => (
                  <p key={r} className="text-xs text-warning" data-testid="value-reason" data-reason={r}>
                    {valuationReasonLabel(r)}
                  </p>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
        {data?.total.currencies.length === 0 && <p className="text-sm text-muted-foreground">No valuation for this period (calculated before valuation, or nothing to value).</p>}
        {(data?.total.unvalued ?? []).map((u) => (
          <p key={u.uom ?? '-'} className="text-xs text-muted-foreground">
            Not priced: <Quantity value={u.quantity} uom={u.uom} />
          </p>
        ))}
        {data && <ValuationStatusBadge status={data.valuationStatus} notApprovedView={choice.shown === 'current' && Boolean(period.approvedValuation)} />}
        {data?.view === 'economic_impact' && <ValuationBreakdown query={query} />}
      </DataState>
    </section>
  );
}
