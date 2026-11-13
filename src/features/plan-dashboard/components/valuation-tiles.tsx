import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLossValue } from '@/api/v2/queries/period-overview';
import type { CurrencyValueView, LedgerKind } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { DisplayCurrencyToggle } from '@/features/display-currency/display-currency-toggle';
import { entriesInCurrency } from '@/features/display-currency/money-format';
import { useDisplayCurrency } from '@/features/display-currency/use-display-currency';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { labelOf, VALUATION_STATUS_LABELS, VALUATION_STATUS_TONES } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf, type StatusTone } from '@/features/ux-kit/status-tone';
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
 * and word, the card's one marker in its head, read first (page 10 ruling 22; UI review 10.8; invariant 3).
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

/** One currency's tile: the amount, its valuation status in the status look (UI review 10.8, X13) and its reasons. */
function ValueTile({ tile, titled }: { tile: CurrencyValueView; titled: boolean }) {
  const { digits } = useCalendarPreference();
  const tone = toneOf(VALUATION_STATUS_TONES, tile.status);
  return (
    <Card data-testid="value-tile" data-currency={tile.currency} data-status={tile.status}>
      {titled && (
        <CardHeader className="pb-1">
          <CardTitle className="text-sm">{tile.currency}</CardTitle>
        </CardHeader>
      )}
      <CardContent className={titled ? 'space-y-1 text-sm' : 'space-y-1 pt-4 text-sm'}>
        <p className="text-lg font-semibold">{formatMoney(tile, digits)}</p>
        <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="value-tile-status">
          {labelOf(VALUATION_STATUS_LABELS, tile.status)}
        </StatusBadge>
        {tile.reasons.map((r) => (
          <p key={r} className="text-xs text-warning" data-testid="value-reason" data-reason={r}>
            {valuationReasonLabel(r)}
          </p>
        ))}
      </CardContent>
    </Card>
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
 * with their unit. An approved revision opens on the view frozen at approval (owner, 18 Oct 2026). A framed card
 * (UI review X20): the title names the view, the one status badge says approved or provisional beside it (10.8); what
 * that means is in the card's help, with the tile title only when tiles of two currencies show (page 10 ruling 22).
 */
export function ValuationTiles({ period, ledger, approvedOnly, historyHref, reviewHref }: ValuationTilesProps) {
  const [wantCurrent, setWantCurrent] = useState(false);
  const choice = valuationChoiceOf(period, wantCurrent);
  const query = { unitIds: [period.unitId], from: period.utcStart, to: period.utcEnd, ledger, approvedOnly, metric: choice.metric };
  const report = useLossValue(query);
  const data = report.data?.data;
  const { currency } = useDisplayCurrency();
  const tiles = entriesInCurrency(data?.total.currencies ?? [], (c) => c.currency, currency);
  const title = `Loss value${data ? ` · ${data.label}` : ''}`;
  const status = data && <ValuationStatusBadge status={data.valuationStatus} notApprovedView={choice.shown === 'current' && Boolean(period.approvedValuation)} />;
  return (
    <Section framed title={title} headingLevel={3} titleAside={status} actions={<DisplayCurrencyToggle />} help={valueHelp()} attributes={{ 'data-testid': 'valuation-tiles' }}>
      <div className="space-y-2">
        {reviewHref && <RestatedValueNote view={period} reviewHref={reviewHref} />}
        {period.approvedValuation && <ValuationBasisNote approved={period.approvedValuation} shown={choice.shown} onShow={(shown) => setWantCurrent(shown === 'current')} historyHref={historyHref} />}
        <DataState state={dataStateOf(report)} error={report.error}>
          <div className="grid gap-2 sm:grid-cols-2">
            {tiles.map((c) => (
              <ValueTile key={c.currency} tile={c} titled={tiles.length > 1} />
            ))}
          </div>
          {data?.total.currencies.length === 0 && <p className="text-sm text-muted-foreground">No valuation for this period (calculated before valuation, or nothing to value).</p>}
          {(data?.total.unvalued ?? []).map((u) => (
            <p key={u.uom ?? '-'} className="text-xs text-muted-foreground">
              Not priced: <Quantity value={u.quantity} uom={u.uom} />
            </p>
          ))}
          {data?.view === 'economic_impact' && <ValuationBreakdown query={query} />}
        </DataState>
      </div>
    </Section>
  );
}
