import { lazy, Suspense, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { PeriodAccountingView } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';
import { AdjustmentsSection } from '../adjustments/adjustments-section';
import { DispositionsSection } from '../dispositions/dispositions-section';
import { EditorProblem } from '../editor/editor-problem';
import { LossLineEditorContent } from '../editor/loss-line-editor';
import { useDraftEditor } from '../hooks/use-draft-editor';
import { usePeriodRegime } from '../hooks/use-period-regime';
import type { usePeriodSelection } from '../hooks/use-period-selection';
import { useRetainedDraft } from '../hooks/use-retained-draft';
import { useWorkflowActions } from '../hooks/use-workflow-actions';
import { periodPath, PERIOD_SECTIONS, sectionsFor, type PeriodSection } from '../model/period-navigation';
import type { PeriodScope } from '../model/period-plan';
import { PeriodActions } from '../workflow/period-actions';
import { AccountingBody } from './accounting-body';
import { ActualsProvenance } from './actuals-provenance';
import { PeriodDraftNotices } from './period-draft-notices';
import { PeriodHeader } from './period-header';
import { PeriodLabels } from './period-labels';
import { PeriodPageHeader, type PeriodChoices } from './period-page-header';

const PeriodHistory = lazy(() => import('../workflow/period-history').then((m) => ({ default: m.PeriodHistory })));

interface Props {
  /** null at `/periods/:periodId` (a period without a plan) */
  planId: string | null;
  periodId: string;
  section: PeriodSection;
  scope: PeriodScope;
  timezone: string;
  data: ReconciliationView;
  accounting: AnalyticsResponse<PeriodAccountingView> | null;
  selection: ReturnType<typeof usePeriodSelection>;
  choices: PeriodChoices | undefined;
  nav: ReactNode;
}

/** The tabs after Accounting (Accounting stays mounted: its draft and dialogs are local state); their content is unchanged. */
function OtherSection({ section, planId, periodId, timezone, data }: Pick<Props, 'section' | 'planId' | 'periodId' | 'timezone' | 'data'>) {
  const { isDeclared } = usePeriodRegime(data);
  if (section === 'actuals') {
    return (
      <div className="space-y-6">
        <ActualsProvenance periodId={periodId} timezone={timezone} declared={isDeclared} />
        <AdjustmentsSection planId={planId} periodId={periodId} />
        <DispositionsSection planId={planId} periodId={periodId} timezone={timezone} />
      </div>
    );
  }
  if (section === 'history') {
    return (
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <PeriodHistory view={data} timezone={timezone} />
      </Suspense>
    );
  }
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
 * One period (owner P02): the title line with the period dropdown and the role's workflow actions, one row of labels,
 * only the blocking notices, the tabs Accounting · Actuals & quality · History and the tab. A single draft owner
 * survives tab changes; the Accounting tab stays mounted (its draft, dialogs and unfinished new line are local state).
 */
export function PeriodWorkspace(props: Props) {
  const { planId, periodId, section, scope, timezone, data, accounting, selection, choices, nav } = props;
  const { state } = useLocation();
  const { canWritePeriods, canViewAnalysis } = useCapabilities();
  const editor = useDraftEditor(data);
  const editable = canWritePeriods && selection.view === 'current' && data.revision.lifecycle === 'draft';
  const basePath = periodPath(planId, periodId);
  const retained = useRetainedDraft(data, editor, editable, basePath);
  const actions = useWorkflowActions(data);
  const header = <PeriodActions view={data} actions={actions} shown={selection.view} onShowCurrent={() => selection.onView('current')} unsavedLines={editor.draft.dirty} timezone={timezone} />;
  return (
    <section data-testid="period-detail" data-lifecycle={data.revision.lifecycle} className="space-y-4">
      <PeriodPageHeader planId={planId} periodId={periodId} section={section} scope={scope} timezone={timezone} isDayGrain={data.isDayGrain} choices={choices} actions={header} />
      <PeriodLabels view={data} unitName={scope.unitName} plan={scope.plan} run={accounting?.data.run ?? null} shown={selection.view} timezone={timezone} />
      <PeriodHeader view={data} />
      {actions.problem && <EditorProblem problem={actions.problem} />}
      <PeriodDraftNotices retained={retained} editable={editable} />
      {editor.draft.dirty && editable && section !== '' && (
        <p role="status" className="rounded-md border border-warning/40 p-3 text-sm">
          Unsaved loss-line changes.{' '}
          <Link className={cn(LINK_CLASS, 'font-medium')} to={`${basePath}${selection.query}`} state={state}>
            Return to Accounting to save or discard.
          </Link>
        </p>
      )}
      {nav}
      <SectionHeading section={section} />
      {canViewAnalysis && (
        <div hidden={section !== ''} data-testid="period-reconciliation-panel">
          <AccountingBody
            view={data}
            ledger={selection.ledger}
            shown={selection.view}
            accounting={accounting}
            timezone={timezone}
            historyHref={`${basePath}/history${selection.query}`}
            active={section === ''}
            lines={<LossLineEditorContent view={data} timezone={timezone} readOnly={!editable || retained.pending !== null || retained.atCapacity} editor={editor} active={section === ''} />}
          />
        </div>
      )}
      <OtherSection section={section} planId={planId} periodId={periodId} timezone={timezone} data={data} />
    </section>
  );
}
