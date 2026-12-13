import { useState, type ReactNode } from 'react';
import { usePeriodSla } from '@/api/v2/queries/period-sla';
import { useProposeCorrection } from '@/api/v2/queries/period-workflow';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { cn } from '@/lib/utils';
import { EditorProblem } from '../editor/editor-problem';
import { useCommandProblem } from '../hooks/use-command-problem';
import { periodRefOf } from '../hooks/use-draft-editor';
import type { WorkflowActions } from '../hooks/use-workflow-actions';
import { correctionDialogText } from '../model/month-lock';
import { HoldControls, holdCommandLabel } from '../sla/hold-controls';
import { ExportDialog, exportBlockedReason, useLossLinesExport } from './export-dialog';
import { ProposeCorrectionDialog, type CorrectionDraft } from './propose-correction-dialog';
import { ReasonConfirm } from './reason-confirm';

type MenuDialog = 'cancel' | 'hold' | 'correction';

export interface PeriodMoreMenuProps {
  view: ReconciliationView;
  actions: WorkflowActions;
  /** "Cancel draft…" is the role's (a period writer's draft) */
  canCancel: boolean;
  timezone: string;
}

/** a refused command keeps its dialog open (the problem is shown in it) */
const orKeepOpen = (done: Promise<boolean>) => done.then((ok) => (ok ? undefined : Promise.reject(new Error('refused'))));

/**
 * A menu entry; a blocked one stays readable and says why on hover (owner 13 Dec 2026), so it is not Radix-disabled
 * (which drops the hover) but inert.
 */
function MenuEntry({ blocked, onSelect, testId, children }: { blocked?: string | null; onSelect: () => void; testId: string; children: ReactNode }) {
  return (
    <DropdownMenuItem
      data-testid={testId}
      aria-disabled={blocked ? true : undefined}
      title={blocked ?? undefined}
      className={cn(blocked && 'cursor-not-allowed opacity-50 focus:bg-transparent')}
      onSelect={(event) => (blocked ? event.preventDefault() : onSelect())}
    >
      {children}
    </DropdownMenuItem>
  );
}

/** Locked month: a correction proposal is the only way to change approved figures (SME R4); paused while closing. */
function correctionState(view: ReconciliationView, canPropose: boolean): { shown: boolean; blocked: string | null } {
  const path = view.monthClose?.correctionPath;
  if (view.revision.lifecycle !== 'approved' || !path || path === 'direct') return { shown: false, blocked: null };
  if (path === 'none') return { shown: true, blocked: 'Corrections are paused while the month is closing: reopen the month or wait until it is locked.' };
  if (!canPropose) return { shown: true, blocked: 'Production accounting or plant management proposes a correction.' };
  if (view.openProposalId || view.publishedRevision === null) return { shown: true, blocked: 'A correction proposal is already open: see History.' };
  return { shown: true, blocked: null };
}

/** The dialogs the menu opens, controlled by the menu (one at a time). */
function MenuDialogs({ view, actions, dialog, setDialog }: { view: ReconciliationView; actions: WorkflowActions; dialog: MenuDialog | null; setDialog: (next: MenuDialog | null) => void }) {
  const { isSuperAdmin } = useCapabilities();
  const sla = usePeriodSla(view.periodId).data;
  const proposal = useProposeCorrection();
  const correction = useCommandProblem();
  const onOpenChange = (which: MenuDialog) => (open: boolean) => setDialog(open ? which : null);
  const problem = actions.problem && <EditorProblem problem={actions.problem} />;
  const propose = (draft: CorrectionDraft) => correction.track(proposal.submit({ period: periodRefOf(view), approvedRevision: view.publishedRevision ?? 0, ...draft }));
  return (
    <>
      <ReasonConfirm open={dialog === 'cancel'} onOpenChange={onOpenChange('cancel')} title="Cancel this draft revision?" description="Its lines are discarded; the period goes back to its last approved figures (or to not reconciled)." confirmLabel="Cancel draft" destructive onConfirm={(reason) => orKeepOpen(actions.cancel(reason))}>
        {problem}
      </ReasonConfirm>
      {sla?.sla && <HoldControls detail={sla} open={dialog === 'hold'} onOpenChange={onOpenChange('hold')} />}
      <ProposeCorrectionDialog open={dialog === 'correction'} onOpenChange={onOpenChange('correction')} onPropose={propose} description={correctionDialogText(view.monthClose, isSuperAdmin)}>
        {correction.problem && <EditorProblem problem={correction.problem} />}
      </ProposeCorrectionDialog>
    </>
  );
}

/**
 * "More" in the page header (owner P02 D3, D5): Cancel draft… (a writer's draft), Pause for late data… / Data
 * arrived… (writers, while a deadline runs), Propose a correction… (a locked month) and the export of the approved loss
 * lines, CSV or PDF (approved revision only). Same dialogs and server calls as before; blocked entries say why.
 */
export function PeriodMoreMenu({ view, actions, canCancel, timezone }: PeriodMoreMenuProps) {
  const { canWritePeriods, canProposeCorrections } = useCapabilities();
  const [dialog, setDialog] = useState<MenuDialog | null>(null);
  const sla = usePeriodSla(view.periodId).data?.sla;
  const exporter = useLossLinesExport(view);
  const exportBlocked = exportBlockedReason(view);
  const correction = correctionState(view, canProposeCorrections);
  const hold = canWritePeriods && sla !== undefined && sla.stage !== 'done';
  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="sm" data-testid="period-more">
            More
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canCancel && <MenuEntry testId="wf-cancel" blocked={actions.pending !== null ? 'A command is running.' : null} onSelect={() => setDialog('cancel')}>Cancel draft…</MenuEntry>}
          {hold && <MenuEntry testId={sla.onHold ? 'hold-release' : 'hold-open'} onSelect={() => setDialog('hold')}>{holdCommandLabel(sla.onHold)}</MenuEntry>}
          {correction.shown && <MenuEntry testId="propose-correction" blocked={correction.blocked} onSelect={() => setDialog('correction')}>Propose a correction…</MenuEntry>}
          <MenuEntry testId="export-start" blocked={exportBlocked} onSelect={() => exporter.start('csv')}>Export loss lines (CSV)</MenuEntry>
          <MenuEntry testId="export-start-pdf" blocked={exportBlocked} onSelect={() => exporter.start('pdf')}>Export loss lines (PDF)</MenuEntry>
        </DropdownMenuContent>
      </DropdownMenu>
      <MenuDialogs view={view} actions={actions} dialog={dialog} setDialog={setDialog} />
      <ExportDialog exporter={exporter} timezone={timezone} />
    </>
  );
}
