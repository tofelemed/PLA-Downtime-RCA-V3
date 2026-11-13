import { Link } from 'react-router-dom';
import type { ReconciliationView, SliceReconciliationView } from '@/api/v2/types/reconciliation';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { periodStopsHref } from '../coding/period-stops-href';
import { stopsCrossCheckOf } from '../model/candidate-derivation';
import { BLOCKING_RESIDUALS } from '../model/display';
import { residualStateOf } from '../model/residual-state';
import { sliceFlagGroups } from '../model/slice-flags';
import { ResidualStateBadge } from './residual-state-badge';
import { ToleranceBadge } from './tolerance-badge';

type FigureKey = keyof Pick<SliceReconciliationView, 'target' | 'actual' | 'gap' | 'attributed' | 'toleranceAdjustment' | 'residual' | 'overAccounted' | 'overproduction' | 'tolerance'>;

/** The plan identity as one equation; the operators are text between the server's figures. */
const EQUATION: Array<{ key: FigureKey; label: string; before?: string }> = [
  { key: 'target', label: 'Target' },
  { key: 'actual', label: 'Actual (good)', before: '−' },
  { key: 'gap', label: 'Gap', before: '=' },
  { key: 'attributed', label: 'Attributed', before: '=' },
  { key: 'toleranceAdjustment', label: 'Tolerance adj.', before: '+' },
  { key: 'residual', label: 'Unaccounted', before: '+' },
];

const CHECKS: Array<{ key: FigureKey; label: string }> = [
  { key: 'overAccounted', label: 'Over-accounted' },
  { key: 'overproduction', label: 'Overproduction' },
  { key: 'tolerance', label: 'Tolerance threshold' },
];

function Figure({ slice, figure, label, emphasis }: { slice: SliceReconciliationView; figure: FigureKey; label: string; emphasis?: boolean }) {
  return (
    <dl data-testid={`figure-${figure}`} data-value={String(slice[figure] ?? '')}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={emphasis ? 'font-semibold text-warning' : 'font-medium'}>
        <Quantity value={slice[figure]} uom={slice.uom} />
      </dd>
    </dl>
  );
}

/** Declared runs: the recovery shares the reconciliation took off the attributed loss (Task 13). */
function RecoveryCheck({ slice }: { slice: SliceReconciliationView }) {
  if (!slice.declaredGain || Number(slice.declaredGain) === 0) return null;
  return (
    <dl data-testid="figure-declaredGain" data-value={slice.declaredGain}>
      <dt className="text-xs text-muted-foreground">Recovery</dt>
      <dd className="font-medium">
        −<Quantity value={slice.declaredGain} uom={slice.uom} />
      </dd>
    </dl>
  );
}

function SliceEquation({ slice }: { slice: SliceReconciliationView }) {
  const state = residualStateOf(slice.flags);
  const blocking = state !== null && BLOCKING_RESIDUALS.has(state);
  return (
    <div role="group" className="flex flex-wrap items-end gap-x-3 gap-y-2 text-sm" aria-label="Target minus actual equals gap equals attributed plus tolerance adjustment plus unaccounted">
      {EQUATION.map(({ key, label, before }) => (
        <div key={key} className="flex items-end gap-3">
          {before && (
            <span aria-hidden className="pb-0.5 text-lg text-muted-foreground">
              {before}
            </span>
          )}
          <Figure slice={slice} figure={key} label={label} emphasis={key === 'residual' && blocking} />
        </div>
      ))}
      <div className="pb-0.5">
        <ResidualStateBadge flags={slice.flags} />
      </div>
    </div>
  );
}

/** Review flags as warning badges (tone, glyph, word), the other flags as one line of text (ruling 14). */
function SliceFlags({ flags }: { flags: readonly string[] }) {
  const { review, info } = sliceFlagGroups(flags);
  return (
    <>
      {review.length > 0 && (
        <div className="flex flex-wrap gap-1" data-testid="slice-review-flags">
          {review.map((label) => (
            <StatusBadge key={label} tone="warning" icon={toneIcon('warning')}>
              {label}
            </StatusBadge>
          ))}
        </div>
      )}
      {info.length > 0 && (
        <p className="text-xs text-muted-foreground" data-testid="slice-flags">
          {info.join(', ')}
        </p>
      )}
    </>
  );
}

/** The stops behind the cross-check, in the Event Hub: the unit, the period window, stops (ruling 15). */
function StopsCrossCheck({ slice, view }: { slice: SliceReconciliationView; view: ReconciliationView }) {
  const check = stopsCrossCheckOf(slice.flags);
  if (!check) return null;
  return (
    <p className="text-xs">
      <Link className="text-primary underline underline-offset-2" to={periodStopsHref(view, 'all')} data-testid="stops-cross-check">
        Stops cross-check: <Quantity value={check.quantity} uom={check.uom} /> recorded in stops
      </Link>
    </p>
  );
}

export interface SliceFiguresProps {
  slice: SliceReconciliationView;
  view: ReconciliationView;
  /** the plan identity as an equation (older servers without a statement) */
  equation: boolean;
  /** the revision's tolerance on this slice's checks line (the first slice: said once) */
  withTolerance: boolean;
  timezone: string;
}

/**
 * A product part's checks under the statement (page 10 rulings 14, 15): the residual state, then the checks line —
 * the tolerance first, the recovery (declared), over-accounted, overproduction and the tolerance threshold — the flags
 * and the stops cross-check; the equation only when the server sent no statement.
 */
export function SliceFigures({ slice, view, equation, withTolerance, timezone }: SliceFiguresProps) {
  return (
    <div className="space-y-2 rounded-md border p-2" data-testid="slice-figures" data-slice-id={slice.sliceId}>
      {equation ? <SliceEquation slice={slice} /> : <ResidualStateBadge flags={slice.flags} />}
      <div role="group" className="flex flex-wrap items-end gap-x-6 gap-y-1 border-t pt-2 text-xs" aria-labelledby={`checks-${slice.sliceId}`} data-testid="slice-checks">
        <span id={`checks-${slice.sliceId}`} className="font-medium text-muted-foreground">
          Checks
        </span>
        {withTolerance && <ToleranceBadge tolerance={view.tolerance} timezone={timezone} />}
        <RecoveryCheck slice={slice} />
        {CHECKS.map(({ key, label }) => (
          <Figure key={key} slice={slice} figure={key} label={label} />
        ))}
      </div>
      <SliceFlags flags={slice.flags} />
      <StopsCrossCheck slice={slice} view={view} />
    </div>
  );
}
