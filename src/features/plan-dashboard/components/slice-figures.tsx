import { Link } from 'react-router-dom';
import type { ReconciliationView, SliceReconciliationView } from '@/api/v2/types/reconciliation';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { cn } from '@/lib/utils';
import { periodStopsHref } from '../coding/period-stops-href';
import { stopsCrossCheckOf } from '../model/candidate-derivation';
import { BLOCKING_RESIDUALS } from '../model/display';
import { residualStateOf } from '../model/residual-state';
import { sliceFlagGroups } from '../model/slice-flags';
import { ResidualStateBadge } from './residual-state-badge';
import { ToleranceBadge } from './tolerance-badge';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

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

/** A check below 640 px reads like a statement row (label left, value right, tabular); from 640 px label over value (10.11). */
const CHECK_ROW = 'flex items-baseline justify-between gap-3 sm:block';
const CHECK_VALUE = 'font-medium tabular-nums text-right sm:text-left';

interface FigureProps {
  slice: SliceReconciliationView;
  figure: FigureKey;
  label: string;
  emphasis?: boolean;
  /** a check of the checks line (a row on phones) rather than a term of the equation */
  check?: boolean;
}

function Figure({ slice, figure, label, emphasis, check = false }: FigureProps) {
  return (
    <dl data-testid={`figure-${figure}`} data-value={String(slice[figure] ?? '')} className={check ? CHECK_ROW : undefined}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn(emphasis ? 'font-semibold text-warning' : 'font-medium', check && CHECK_VALUE)}>
        <Quantity value={slice[figure]} uom={slice.uom} />
      </dd>
    </dl>
  );
}

/** Declared runs: the recovery shares the reconciliation took off the attributed loss (Task 13). */
function RecoveryCheck({ slice }: { slice: SliceReconciliationView }) {
  if (!slice.declaredGain || Number(slice.declaredGain) === 0) return null;
  return (
    <dl data-testid="figure-declaredGain" data-value={slice.declaredGain} className={CHECK_ROW}>
      <dt className="text-xs text-muted-foreground">Recovery</dt>
      <dd className={CHECK_VALUE}>
        −<Quantity value={slice.declaredGain} uom={slice.uom} />
      </dd>
    </dl>
  );
}

/** The equation layout of an older server without a statement: the state comes from the product part's own flags. */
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
        <ResidualStateBadge state={state} />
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
export function StopsCrossCheck({ slice, view }: { slice: SliceReconciliationView; view: ReconciliationView }) {
  const check = stopsCrossCheckOf(slice.flags);
  if (!check) return null;
  return (
    <p className="text-xs">
      <Link className={LINK_CLASS} to={periodStopsHref(view, 'all')} data-testid="stops-cross-check">
        Stops cross-check: <Quantity value={check.quantity} uom={check.uom} /> recorded in stops
      </Link>
    </p>
  );
}

interface ChecksProps {
  slice: SliceReconciliationView;
  view: ReconciliationView;
  withTolerance: boolean;
  timezone: string;
  /** a line sits above the checks (the equation): only then a rule between them (10.11) */
  ruled: boolean;
}

/**
 * The checks: "Checks" and the tolerance on one line, then the recovery (declared), over-accounted, overproduction and
 * the tolerance threshold — from 640 px all on that line, below it one row each, like the statement rows (10.11).
 */
function SliceChecks({ slice, view, withTolerance, timezone, ruled }: ChecksProps) {
  return (
    <div role="group" className={cn('grid gap-y-1 text-xs sm:flex sm:flex-wrap sm:items-end sm:gap-x-6', ruled && 'border-t pt-2')} aria-labelledby={`checks-${slice.sliceId}`} data-testid="slice-checks">
      <div className="flex flex-wrap items-center gap-2 sm:contents">
        <span id={`checks-${slice.sliceId}`} className="font-medium text-muted-foreground">
          Checks
        </span>
        {withTolerance && <ToleranceBadge tolerance={view.tolerance} timezone={timezone} />}
      </div>
      <RecoveryCheck slice={slice} />
      {CHECKS.map(({ key, label }) => (
        <Figure key={key} slice={slice} figure={key} label={label} check />
      ))}
    </div>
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
  /** a box of its own; false inside the framed "Accounting result" card, whose body has no inner frames (X20) */
  boxed?: boolean;
}

/**
 * A product part's checks under the statement (page 10 rulings 14, 15): the checks line — the tolerance first, the
 * recovery (declared), over-accounted, overproduction and the tolerance threshold — the flags and the stops
 * cross-check; the equation with its state only when the server sent no statement (the residual state is otherwise the
 * period summary's, in the card head: UI review 10.1).
 */
export function SliceFigures({ slice, view, equation, withTolerance, timezone, boxed = true }: SliceFiguresProps) {
  return (
    <div className={cn('space-y-2', boxed && 'rounded-md border p-2')} data-testid="slice-figures" data-slice-id={slice.sliceId}>
      {equation && <SliceEquation slice={slice} />}
      <SliceChecks slice={slice} view={view} withTolerance={withTolerance} timezone={timezone} ruled={equation} />
      <SliceFlags flags={slice.flags} />
      <StopsCrossCheck slice={slice} view={view} />
    </div>
  );
}
