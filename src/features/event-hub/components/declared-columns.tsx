import { Fragment } from 'react';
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

/** The muted parts under the shortfall: one line "Planned 240.00 · Actual 215.00", or `stacked`, one part per line. */
function DeclaredParts({ planned, actual, stacked }: { planned: string | null; actual: string | null; stacked: boolean }) {
  const parts = [
    { key: 'planned', text: planned && `Planned ${planned}` },
    { key: 'actual', text: actual && `Actual ${actual}` },
  ].filter((part) => Boolean(part.text));
  if (parts.length === 0) return null;
  return (
    <span className="block text-xs text-muted-foreground">
      {parts.map((part, i) => (
        <Fragment key={part.key}>
          {!stacked && i > 0 && ' · '}
          <span className={stacked ? 'block' : undefined} data-testid={`event-declared-${part.key}`}>
            {part.text}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/**
 * The declared loss of a production loss day (page 29 ruling 16): the shortfall, then a muted "Planned 240.00 · Actual
 * 215.00" (below 1280 px "Planned 240.00" over "Actual 215.00", fix round 29.3); parts the day does not have are left
 * out; blank for any other kind of event.
 */
export function DeclaredLossCell({ event, stacked = false }: { event: ProductionEventView; stacked?: boolean }) {
  const figure = useDeclaredFigure(event);
  const shortfall = figure('shortfall');
  const planned = figure('planned');
  const actual = figure('actual');
  if (!shortfall && !planned && !actual) return null;
  return (
    <span className="block whitespace-nowrap">
      {shortfall && <span className="block" data-testid="event-declared-shortfall">{shortfall}</span>}
      <DeclaredParts planned={planned} actual={actual} stacked={stacked} />
    </span>
  );
}

/** The phone row's line (page 29 ruling 18): "Declared loss 25.00 t · planned 240.00 · actual 215.00", parts it has only. */
export function DeclaredLossLine({ event }: { event: ProductionEventView }) {
  const figure = useDeclaredFigure(event);
  const uom = event.declaredFigures?.uom || '—';
  const shortfall = figure('shortfall');
  const parts = [shortfall && `Declared loss ${shortfall} ${uom}`, figure('planned') && `planned ${figure('planned')}`, figure('actual') && `actual ${figure('actual')}`].filter(Boolean);
  return <span data-testid="event-declared-line">{parts.join(' · ')}</span>;
}

/** One declared figure in its own cell (owner 13 Dec 2026: one value per cell); blank for any other kind of event. */
export function DeclaredFigureCell({ event, figure }: { event: ProductionEventView; figure: Figure }) {
  const value = useDeclaredFigure(event)(figure);
  return value ? <span data-testid={`event-declared-${figure}`}>{value}</span> : null;
}
