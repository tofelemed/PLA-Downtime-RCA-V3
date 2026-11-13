import type { ProductionEventView } from '@/api/v2/types/events';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { isProductionLoss } from '../model/production-loss';

type Figure = 'planned' | 'actual' | 'shortfall';

/** A declared figure of a production loss event, in the app's quantity digits; null when the event has none. */
function useDeclaredFigure(event: ProductionEventView) {
  const { decimal } = useNumberFormat();
  return (figure: Figure): string | null => {
    const value = isProductionLoss(event) ? event.declaredFigures?.[figure] : null;
    return value === null || value === undefined ? null : decimal(String(value), QUANTITY_DIGITS);
  };
}

/**
 * The declared loss of a production loss day (page 29 ruling 16): the shortfall, then a muted "Planned 240.00 · Actual
 * 215.00"; parts the day does not have are left out; blank for any other kind of event.
 */
export function DeclaredLossCell({ event }: { event: ProductionEventView }) {
  const figure = useDeclaredFigure(event);
  const shortfall = figure('shortfall');
  const planned = figure('planned');
  const actual = figure('actual');
  const parts = [planned && <span key="planned" data-testid="event-declared-planned">Planned {planned}</span>, actual && <span key="actual" data-testid="event-declared-actual">Actual {actual}</span>].filter(Boolean);
  if (!shortfall && parts.length === 0) return null;
  return (
    <span className="block whitespace-nowrap">
      {shortfall && <span className="block" data-testid="event-declared-shortfall">{shortfall}</span>}
      {parts.length > 0 && (
        <span className="block text-xs text-muted-foreground">
          {parts.map((part, i) => (
            <span key={i}>
              {i > 0 && ' · '}
              {part}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/** The phone row's line (page 29 ruling 18): "Declared loss 25.00 t · planned 240.00 · actual 215.00", parts it has only. */
export function DeclaredLossLine({ event }: { event: ProductionEventView }) {
  const figure = useDeclaredFigure(event);
  const uom = event.declaredFigures?.uom ?? 't';
  const shortfall = figure('shortfall');
  const parts = [shortfall && `Declared loss ${shortfall} ${uom}`, figure('planned') && `planned ${figure('planned')}`, figure('actual') && `actual ${figure('actual')}`].filter(Boolean);
  return <span data-testid="event-declared-line">{parts.join(' · ')}</span>;
}
