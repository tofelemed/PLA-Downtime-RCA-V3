import { lazy, Suspense, useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useWaterfall } from '@/api/v2/queries/period-overview';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { LedgerKind, PeriodAccountingView, RevisionSelector, WaterfallView } from '@/api/v2/types/period-overview';
import type { ReconciliationView, SliceReconciliationView } from '@/api/v2/types/reconciliation';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { NoticesGlyph } from '@/features/pla-analytics/components/notices-glyph';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Quantity } from '@/features/ux-kit/quantity';
import { usePeriodRegime } from '../hooks/use-period-regime';
import { useStatementHelp } from '../hooks/use-statement-help';
import { CLOSE_CHECK_FLAGS } from '../model/close-checks';
import { sliceFlagGroups } from '../model/slice-flags';
import { LedgerComparison } from './ledger-comparison';
import { LossAccountingStatement } from './loss-accounting-statement';
import { SliceFigures, StopsCrossCheck } from './slice-figures';
import { ClosingBadge, waterfallExcludedText } from './waterfall-closing';

const WaterfallBody = lazy(() => import('./waterfall-panel').then((m) => ({ default: m.WaterfallBody })));

type StatementMode = 'statement' | 'waterfall' | 'raw';

export interface StatementCardProps {
  view: ReconciliationView;
  ledger: LedgerKind;
  shown: RevisionSelector;
  /** the shown revision's run totals ("Before decisions"); null before they load */
  accounting: AnalyticsResponse<PeriodAccountingView> | null;
  timezone: string;
  /** the tab is shown: the waterfall is read only then (a hidden tab reads nothing it does not show) */
  active?: boolean;
}

const CAPACITY_NOTE = 'The statement and the loss lines are on the plan ledger; the capacity ledger shows in Waterfall and Before decisions.';

/** The card's one "!" (owner P02): the flags not said by a Close checks row or a label, the ledger note, the waterfall's gaps. */
function noticeLines(view: ReconciliationView, ledger: LedgerKind, waterfall: WaterfallView | undefined): string[] {
  const flags = view.slices.flatMap((slice) => slice.flags).filter((flag) => !CLOSE_CHECK_FLAGS.has(flag));
  const { review, info } = sliceFlagGroups(flags);
  const excluded = waterfall ? waterfallExcludedText(waterfall) : null;
  return [...review, ...info, ...(ledger === 'capacity' ? [CAPACITY_NOTE] : []), ...(excluded ? [excluded] : [])];
}

/** The "?": the statement identity with the server's figures; on a declared period also how a loss line is sized. */
function useHelp(view: ReconciliationView, declared: boolean): CardHelpContent | undefined {
  const help = useStatementHelp(view.statement, { title: 'About the accounting result' });
  if (!help || !declared) return help;
  return { ...help, sections: [...help.sections, { heading: 'Declared basis', lines: ['Loss line = OT shortfall × the reason’s share'] }] };
}

/** Checks that are not zero, as labelled values (owner P02: the "0 t" rows go). */
function NonZeroChecks({ slice }: { slice: SliceReconciliationView }) {
  const shown = ([['overAccounted', 'Over-accounted'], ['overproduction', 'Overproduction']] as const).filter(([key]) => slice[key] !== null && Number(slice[key]) !== 0);
  if (shown.length === 0) return null;
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm" data-testid="slice-checks">
      {shown.map(([key, label]) => (
        <div key={key} className="flex items-baseline gap-2" data-testid={`figure-${key}`} data-value={slice[key] ?? ''}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium tabular-nums">
            <Quantity value={slice[key]} uom={slice.uom} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The statement view: the server's statement (or, from an older server, each product part's equation), its non-zero checks and the stops cross-check. */
function StatementView({ view, timezone }: { view: ReconciliationView; timezone: string }) {
  if (view.slices.length === 0 && !view.statement) return <p className="text-sm text-muted-foreground">No calculated product parts yet (recompute the period).</p>;
  return (
    <div className="space-y-3">
      {view.statement && <LossAccountingStatement statement={view.statement} marker={false} captionInHead />}
      {view.slices.map((slice, index) =>
        view.statement ? (
          <div key={slice.sliceId} className="space-y-1" data-testid="slice-figures" data-slice-id={slice.sliceId}>
            <NonZeroChecks slice={slice} />
            <StopsCrossCheck slice={slice} view={view} />
          </div>
        ) : (
          <SliceFigures key={slice.sliceId} slice={slice} view={view} equation withTolerance={index === 0} timezone={timezone} boxed={false} />
        ),
      )}
    </div>
  );
}

function ModeToggle({ mode, onMode, raw }: { mode: StatementMode; onMode: (mode: StatementMode) => void; raw: boolean }) {
  return (
    <ToggleGroup type="single" size="sm" value={mode} onValueChange={(next) => next && onMode(next as StatementMode)} aria-label="Accounting result view" data-testid="statement-mode">
      <ToggleGroupItem value="statement">Statement</ToggleGroupItem>
      <ToggleGroupItem value="waterfall">Waterfall</ToggleGroupItem>
      {raw && <ToggleGroupItem value="raw">Before decisions</ToggleGroupItem>}
    </ToggleGroup>
  );
}

/**
 * "Accounting result" (owner P02, Accounting tab): the period's statement with its views — Statement, Waterfall (D4:
 * the chart, no bar table) and Before decisions (D7: the run's raw ledger totals, writers and approvers only). One
 * Provisional mark until approved, the identity behind "?", every flag and gap behind one "!". All figures are the server's.
 */
export function StatementCard({ view, ledger, shown, accounting, timezone, active = true }: StatementCardProps) {
  const { canWritePeriods, canApproveRevisions } = useCapabilities();
  const { isDeclared } = usePeriodRegime(view);
  const raw = canWritePeriods || canApproveRevisions;
  const [chosen, setMode] = useState<StatementMode>('statement');
  const mode = chosen === 'raw' && !raw ? 'statement' : chosen;
  const waterfall = useWaterfall(active ? [view.periodId] : [], ledger, shown);
  const help = useHelp(view, isDeclared);
  const provisional = view.statement ? view.statement.revisionState === 'provisional' : view.revision.lifecycle !== 'approved';
  const closes = mode === 'waterfall' && waterfall.data ? <ClosingBadge closes={waterfall.data.closes} /> : null;
  const state = dataStateOf(waterfall, { isEmpty: waterfall.data !== undefined && waterfall.data.bars.length === 0 });
  return (
    <ReportCard
      title="Accounting result"
      testId="reconciliation-summary"
      splitHead
      provisional={provisional}
      badge={closes}
      help={help}
      titleAside={<NoticesGlyph lines={noticeLines(view, ledger, waterfall.data)} testId="statement-notices" />}
      actions={<ModeToggle mode={mode} onMode={setMode} raw={raw} />}
      attributes={{ 'data-mode': mode }}
    >
      {mode === 'statement' && <StatementView view={view} timezone={timezone} />}
      {mode === 'waterfall' && (
        <DataState state={state} error={waterfall.error} detail={state === 'empty' ? 'No computable product part of the period for this ledger.' : undefined}>
          <Suspense fallback={<Skeleton className="h-48 w-full" />}>{waterfall.data && <WaterfallBody data={waterfall.data} />}</Suspense>
        </DataState>
      )}
      {mode === 'raw' && <LedgerComparison accounting={accounting} ledger={ledger} declared={isDeclared} bare />}
    </ReportCard>
  );
}
