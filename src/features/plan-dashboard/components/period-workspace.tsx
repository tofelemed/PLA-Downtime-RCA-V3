import { lazy, Suspense, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { PeriodAccountingView } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { AdjustmentsSection } from '../adjustments/adjustments-section';
import { DispositionsSection } from '../dispositions/dispositions-section';
import { LossLineEditorContent } from '../editor/loss-line-editor';
import { useDraftEditor } from '../hooks/use-draft-editor';
import { useRetainedDraft } from '../hooks/use-retained-draft';
import { usePeriodRegime } from '../hooks/use-period-regime';
import type { usePeriodSelection } from '../hooks/use-period-selection';
import { useWorkflowActions, type WorkflowActions } from '../hooks/use-workflow-actions';
import { periodPath, PERIOD_SECTIONS, sectionsFor, type PeriodSection } from '../model/period-navigation';
import { stickyPlacement } from '../model/workflow-blockers';
import { StickyWorkflowBar } from '../workflow/sticky-workflow-bar';
import { ActualsProvenance } from './actuals-provenance';
import { LedgerComparison } from './ledger-comparison';
import type { PeriodPlan } from '../model/period-plan';
import { PeriodDraftNotices } from './period-draft-notices';
import { PeriodFactsLine } from './period-facts-line';
import { PeriodHeader } from './period-header';
import { ReconciliationSummary } from './reconciliation-summary';
import { ReviewSection } from './review-section';
import { ValuationTiles } from './valuation-tiles';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

const WaterfallPanel = lazy(() => import('./waterfall-panel').then((m) => ({ default: m.WaterfallPanel })));
const PeriodHistory = lazy(() => import('../workflow/period-history').then((m) => ({ default: m.PeriodHistory })));

interface Props {
  /** null at `/periods/:periodId` (a period without a plan) */
  planId: string | null;
  periodId: string;
  section: PeriodSection;
  /** the plan the period is opened under; null for a period without a plan */
  plan: PeriodPlan | null;
  timezone: string;
  data: ReconciliationView;
  accounting: AnalyticsResponse<PeriodAccountingView> | null;
  selection: ReturnType<typeof usePeriodSelection>;
  nav: ReactNode;
}

/** The tabs after Reconciliation (Reconciliation stays mounted: its draft and dialogs are local state). */
function OtherSection({ props, actions, basePath }: { props: Props; actions: WorkflowActions; basePath: string }) {
  const { section, planId, periodId, timezone, data, selection } = props;
  const { view, ledger, onView, query: search } = selection;
  const { isDeclared } = usePeriodRegime(data);
  if (section === 'actuals') return <div className="space-y-6"><ActualsProvenance periodId={periodId} timezone={timezone} declared={isDeclared} /><AdjustmentsSection planId={planId} periodId={periodId} /><DispositionsSection planId={planId} periodId={periodId} timezone={timezone} /></div>;
  if (section === 'review') return <ReviewSection data={data} view={view} timezone={timezone} periodId={periodId} onView={onView} actions={actions} />;
  if (section === 'value') return <ValuationTiles key={data.revision.id} period={data} ledger={ledger} approvedOnly={view === 'approved'} historyHref={`${basePath}/history${search}`} reviewHref={`${basePath}/review${search}`} />;
  if (section === 'history') return <Suspense fallback={<Skeleton className="h-24 w-full" />}><PeriodHistory view={data} timezone={timezone} /></Suspense>;
  return null;
}

/**
 * The section's heading: for screen readers under the tabs; shown when the user reaches one section only and no tab row
 * is drawn (an operator, UI review 10.14).
 */
function SectionHeading({ section }: { section: PeriodSection }) {
  const { canViewAnalysis } = useCapabilities();
  const single = sectionsFor(canViewAnalysis).length < 2;
  return (
    <h2 className={single ? 'text-lg font-semibold tracking-tight' : 'sr-only'} data-testid="period-section-heading">
      {PERIOD_SECTIONS.find((item) => item.path === section)?.label}
    </h2>
  );
}

/**
 * One period's sections under the band (page 10 rulings 8–12): the workflow strip, its notes and the period's facts,
 * the tabs and the section (its heading for screen readers, visible for a single section). A single draft owner
 * survives section changes.
 */
export function PeriodWorkspace(props: Props) {
  const { planId, periodId, section, plan, timezone, data, accounting, selection, nav } = props;
  const { state } = useLocation();
  const { canWritePeriods } = useCapabilities();
  const editor = useDraftEditor(data);
  const editable = canWritePeriods && selection.view === 'current' && data.revision.lifecycle === 'draft';
  const basePath = periodPath(planId, periodId);
  const retained = useRetainedDraft(data, editor, editable, basePath);
  const actions = useWorkflowActions(data);
  const { isDeclared } = usePeriodRegime(data);
  return (
    <section data-testid="period-detail" data-lifecycle={data.revision.lifecycle} className="space-y-5">
      <StickyWorkflowBar view={data} actions={actions} unsavedLines={editor.draft.dirty} {...stickyPlacement(section, selection.view)} />
      <PeriodHeader view={data} />
      <PeriodDraftNotices retained={retained} editable={editable} />
      <PeriodFactsLine view={data} plan={plan} run={accounting?.data.run ?? null} timezone={timezone} />
      {editor.draft.dirty && editable && section !== '' && <p role="status" className="rounded-md border border-warning/40 p-3 text-sm">Unsaved loss-line changes. <Link className={cn(LINK_CLASS, 'font-medium')} to={`${basePath}${selection.query}`} state={state}>Return to Reconciliation to save or discard.</Link></p>}
      {nav}
      <SectionHeading section={section} />
      {/* Keep the editor subtree alive too: unfinished manual-line fields and conflict dialogs are local state. */}
      <div hidden={section !== ''} className="space-y-6" data-testid="period-reconciliation-panel">
        <ReconciliationSummary view={data} ledger={selection.ledger} accounting={accounting} timezone={timezone} shown={selection.view} framed>
          <LedgerComparison accounting={accounting} ledger={selection.ledger} declared={isDeclared} />
        </ReconciliationSummary>
        <LossLineEditorContent view={data} timezone={timezone} readOnly={!editable || retained.pending !== null || retained.atCapacity} editor={editor} />
        {section === '' && <Suspense fallback={<Skeleton className="h-48 w-full" />}><WaterfallPanel periodId={periodId} ledger={selection.ledger} view={selection.view} /></Suspense>}
      </div>
      <OtherSection props={props} actions={actions} basePath={basePath} />
    </section>
  );
}
