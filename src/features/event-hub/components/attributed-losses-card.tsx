import { useEventAttributedLosses } from '@/api/v2/queries/production-events';
import type { AttributedPeriodView, ProductionEventView } from '@/api/v2/types/events';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DisplayCurrencyToggle } from '@/features/display-currency/display-currency-toggle';
import { entriesInCurrency } from '@/features/display-currency/money-format';
import { useDisplayCurrency } from '@/features/display-currency/use-display-currency';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { labelOf, LOSS_KIND_LABELS } from '@/features/ux-kit/labels';
import { valueBasisLabel } from '@/features/ux-kit/labels/value-basis';
import { Section } from '@/features/ux-kit/page-layout';
import { Quantity } from '@/features/ux-kit/quantity';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { StatusIcon } from '@/lib/icons';
import { useDeclaredScope } from '../hooks/use-declared-scope';
import { usePlantFormat } from '../hooks/use-plant-format';
import { attributedHelp } from '../model/event-detail-help';
import { periodLabel } from '../model/period-label';
import { isProductionLoss } from '../model/production-loss';
import { AttributedValueText } from './attributed-value-text';
import { PeriodLink } from './period-link';

/**
 * "Approved · revision 3" = the published revision's lines (success); "Provisional · revision 1" = an open revision's
 * proposals (warning, with the app's pending glyph as `StatementMarker` has it: fix round 30.3).
 */
function PeriodStatus({ item }: { item: AttributedPeriodView }) {
  const approved = item.status === 'approved';
  return (
    <StatusBadge tone={approved ? 'success' : 'warning'} icon={approved ? StatusIcon.success : StatusIcon.pending} data-testid="attributed-status">
      {approved ? 'Approved' : 'Provisional'} · revision {item.revision}
    </StatusBadge>
  );
}

function PeriodValues({ item }: { item: AttributedPeriodView }) {
  const { currency } = useDisplayCurrency();
  const values = entriesInCurrency(item.values ?? [], (value) => value.currency, currency);
  if (values.length === 0) return <p className="text-xs text-muted-foreground" data-testid="attributed-no-value">No value stated for this period.</p>;
  return (
    <ul aria-label="Value">
      {values.map((value) => (
        <li key={value.currency}>
          <AttributedValueText value={value} />
        </li>
      ))}
    </ul>
  );
}

function AttributedPeriodRow({ item }: { item: AttributedPeriodView }) {
  const { shortDay } = usePlantFormat();
  // owner 19 Oct 2026 (QA audit): no money for operators
  const { canViewMoney } = useCapabilities();
  return (
    <li className="space-y-1 border-b pb-2 text-sm last:border-b-0" data-testid="attributed-period" data-period-id={item.periodId}>
      <div className="flex flex-wrap items-center gap-2">
        <PeriodLink periodId={item.periodId} planId={item.planId} approved={item.status === 'approved'} testId="attributed-period-link">
          {periodLabel(item.localDate, item.shiftName, shortDay)}
        </PeriodLink>
        <PeriodStatus item={item} />
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-0.5" aria-label="Lost quantities">
        {item.quantities.map((row) => (
          <li key={`${row.kind}:${row.uom ?? '-'}`} data-testid="attributed-quantity">
            <span className="text-muted-foreground">{labelOf(LOSS_KIND_LABELS, row.kind)} </span>
            <Quantity value={row.quantity} uom={row.uom} />
          </li>
        ))}
      </ul>
      {canViewMoney && <PeriodValues item={item} />}
    </li>
  );
}

/** Page 30 ruling 21: on a declared unit a stop creates no loss lines; the day's declared loss is in Day accounting. */
function useEmptyText(event: ProductionEventView): string {
  const declared = useDeclaredScope([event.unitId]);
  if (declared && !isProductionLoss(event)) return 'No loss lines: on a declared plant stops create none. The day’s declared loss is in Day accounting.';
  return 'No loss attributed to this event yet.';
}

/**
 * G-2(b) as the report card "Attributed losses" (page 30 ruling 20): the loss the event carries in each period it
 * touched, from the stored plan-ledger lines (approved or provisional, as the server labels them): quantities per kind
 * and unit, the value in the display currency and its basis (money roles). Rows are never summed in the browser.
 */
export function AttributedLossesCard({ event }: { event: ProductionEventView }) {
  const query = useEventAttributedLosses(event.id);
  const data = query.data;
  const { canViewMoney } = useCapabilities();
  const declared = useDeclaredScope([event.unitId]);
  const emptyText = useEmptyText(event);
  const state = dataStateOf(query, { isEmpty: data !== undefined && data.items.length === 0 });
  return (
    <Section framed title="Attributed losses" actions={canViewMoney ? <DisplayCurrencyToggle /> : undefined} help={attributedHelp({ declared })} attributes={{ 'data-testid': 'attributed-losses' }}>
      <DataState state={state} error={query.error} onRetry={() => void query.refetch()} detail={state === 'empty' ? emptyText : undefined}>
        {data && (
          <div className="space-y-2">
            <ul className="space-y-2">
              {data.items.map((item) => (
                <AttributedPeriodRow key={`${item.periodId}:${item.revisionId}`} item={item} />
              ))}
            </ul>
            {canViewMoney && data.valuationView && (
              <p className="text-xs text-muted-foreground" data-testid="attributed-valuation-view">
                {valueBasisLabel(data.valuationView)}
              </p>
            )}
            {data.truncated && (
              <WarningNote lead="Not every period is listed:" testId="attributed-truncated">
                only the earliest periods are listed; this event touched more.
              </WarningNote>
            )}
          </div>
        )}
      </DataState>
    </Section>
  );
}
