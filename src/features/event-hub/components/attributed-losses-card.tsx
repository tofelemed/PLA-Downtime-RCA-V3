import { useEventAttributedLosses } from '@/api/v2/queries/production-events';
import type { AttributedPeriodView, EventAttributedLossesView, ProductionEventView } from '@/api/v2/types/events';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { usdEntries } from '@/features/ux-kit/format/money-format';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { labelOf, LOSS_KIND_LABELS } from '@/features/ux-kit/labels';
import { valueBasisLabel } from '@/features/ux-kit/labels/value-basis';
import { Section } from '@/features/ux-kit/page-layout';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { StatusIcon } from '@/lib/icons';
import { useDeclaredScope } from '../hooks/use-declared-scope';
import { usePlantFormat } from '../hooks/use-plant-format';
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
  const values = usdEntries(item.values ?? [], (value) => value.currency);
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

/** The head's label: the value basis (money roles), beside the title. */
function HeadLabels({ data }: { data: EventAttributedLossesView | undefined }) {
  const { canViewMoney } = useCapabilities();
  if (!data || !canViewMoney || !data.valuationView) return null;
  return (
    <StatusBadge tone="neutral" data-testid="attributed-valuation-view">
      {valueBasisLabel(data.valuationView)}
    </StatusBadge>
  );
}

/** The "!" at the head's right end when the event touched more periods than are listed (owner 14 Dec 2026). */
function TruncatedGlyph({ data }: { data: EventAttributedLossesView | undefined }) {
  return data?.truncated ? <WarnGlyph text="Not every period is listed: only the earliest periods are listed; this event touched more." testId="attributed-truncated" /> : null;
}

/**
 * G-2(b) as the report card "Attributed losses" (page 30 ruling 20): the loss the event carries in each period it
 * touched, from the stored plan-ledger lines (approved or provisional, as the server labels them): quantities per kind
 * and unit, the value in US dollars (money roles) with its basis in the head. Rows are never summed in the browser.
 */
export function AttributedLossesCard({ event, className }: { event: ProductionEventView; className?: string }) {
  const query = useEventAttributedLosses(event.id);
  const data = query.data;
  const emptyText = useEmptyText(event);
  const state = dataStateOf(query, { isEmpty: data !== undefined && data.items.length === 0 });
  return (
    <Section framed title="Attributed losses" titleAside={<HeadLabels data={data} />} notices={<TruncatedGlyph data={data} />} className={className} attributes={{ 'data-testid': 'attributed-losses' }}>
      <DataState state={state} error={query.error} onRetry={() => void query.refetch()} detail={state === 'empty' ? emptyText : undefined}>
        {data && (
          <ul className="space-y-2">
            {data.items.map((item) => (
              <AttributedPeriodRow key={`${item.periodId}:${item.revisionId}`} item={item} />
            ))}
          </ul>
        )}
      </DataState>
    </Section>
  );
}
