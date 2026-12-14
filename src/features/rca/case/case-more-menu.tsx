import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDismissRcaRecommendation } from '@/api/v2/queries/rca-commands';
import { useReevaluateRecommendations } from '@/api/v2/queries/rca-reevaluations';
import type { RcaRecommendationView } from '@/api/v2/types/rca';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ReasonConfirm } from '@/features/plan-dashboard/workflow/reason-confirm';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { recommendationText } from '../model/rca-labels';
import { useRcaTaskCreator } from './actions/create-task-button';
import { useCaseWorkspace } from './case-context';
import { CaseExportItems } from './case-export-menu';
import { CaseExportPdf } from './case-export-pdf';
import { DeleteCaseDialog, useCanDeleteCase } from './delete-case';
import { useCopyCaseLink } from './use-copy-case-link';

type MenuDialog = 'pdf' | 'dismiss' | 'delete';

/** "Dismiss the re-evaluation…" of a closed investigation whose failure mode recurs: a required reason, as on Overview before. */
function DismissReevaluation({ recommendation, open, onOpenChange }: { recommendation: RcaRecommendationView; open: boolean; onOpenChange: (open: boolean) => void }) {
  const dismiss = useDismissRcaRecommendation();
  return (
    <ReasonConfirm
      open={open}
      onOpenChange={onOpenChange}
      title="Dismiss this recommendation?"
      description={`Re-evaluation recommended: ${recommendationText(recommendation)}. Say why the closed investigation does not need to be reopened.`}
      confirmLabel="Dismiss recommendation"
      onConfirm={(reason) => dismiss.submit({ id: recommendation.id, reason })}
    >
      {dismiss.error ? <FriendlyErrorAlert error={dismiss.error} /> : null}
    </ReasonConfirm>
  );
}

/** What the menu offers this user on this investigation. */
function useMenuChoices() {
  const { rca, readOnly } = useCaseWorkspace();
  const { canViewMoney, canWriteRca } = useCapabilities();
  const recurred = useReevaluateRecommendations(rca.id, rca.status === 'Closed').data ?? [];
  const deletable = useCanDeleteCase();
  return { pdf: canViewMoney, task: !readOnly, reevaluation: canWriteRca && rca.status === 'Closed' ? recurred[0] : undefined, deletable };
}

/**
 * "More" in the header (owner P03 D5–D6, as the period page's): Export PDF (money roles; the server's PDF job in a small
 * dialog), Export data (JSON and CSV), Copy link, Create investigation task and Tasks (writers on an open investigation),
 * Dismiss the re-evaluation (a recurring closed investigation) and Delete… (an open investigation without links). Same
 * requests, files and confirmations as before.
 */
export function CaseMoreMenu() {
  const navigate = useNavigate();
  const copyLink = useCopyCaseLink();
  const task = useRcaTaskCreator({});
  const choices = useMenuChoices();
  const [dialog, setDialog] = useState<MenuDialog | null>(null);
  const onOpenChange = (which: MenuDialog) => (open: boolean) => setDialog(open ? which : null);
  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" data-testid="case-more">
            More
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {choices.pdf && <DropdownMenuItem onSelect={() => setDialog('pdf')} data-testid="case-export-pdf-open">Export PDF…</DropdownMenuItem>}
          <CaseExportItems />
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void copyLink()} data-testid="copy-case-link">Copy link</DropdownMenuItem>
          {choices.task && <DropdownMenuItem disabled={task.busy || !task.ready} onSelect={() => void task.run()} data-testid="create-case-task">Create investigation task</DropdownMenuItem>}
          <DropdownMenuItem onSelect={() => navigate('/tasks')} data-testid="open-tasks">Tasks</DropdownMenuItem>
          {choices.reevaluation && <DropdownMenuItem onSelect={() => setDialog('dismiss')} data-testid="dismiss-reevaluation">Dismiss the re-evaluation…</DropdownMenuItem>}
          {choices.deletable && <DropdownMenuItem onSelect={() => setDialog('delete')} data-testid="delete-case">Delete…</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      {choices.pdf && (
        <DialogShell open={dialog === 'pdf'} onOpenChange={onOpenChange('pdf')} title="Export PDF" testId="case-export-pdf-dialog">
          <CaseExportPdf />
        </DialogShell>
      )}
      {choices.reevaluation && <DismissReevaluation recommendation={choices.reevaluation} open={dialog === 'dismiss'} onOpenChange={onOpenChange('dismiss')} />}
      {choices.deletable && <DeleteCaseDialog open={dialog === 'delete'} onOpenChange={onOpenChange('delete')} />}
    </>
  );
}
