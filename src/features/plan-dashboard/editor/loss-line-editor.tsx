import { useId } from 'react';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { plural } from '@/features/ux-kit/format/plural';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useDraftEditor, type DraftEditor } from '../hooks/use-draft-editor';
import { addManual } from '../model/draft-lines';
import { issuesByRow } from '../model/workflow-errors';
import { countDraftChanges } from '../model/draft-changes';
import { ConflictDialogs } from './conflict-dialogs';
import { DecisionDialog } from './decision-dialog';
import { DiscardChanges } from './discard-changes';
import { EditorProblem } from './editor-problem';
import { LineDialog } from './line-dialog';
import { LineIssueList } from './line-issue-list';
import { lossLineRows } from './loss-line-rows';
import { LossLinesTable } from './loss-lines-table';
import { ManualLineForm } from './manual-line-form';
import { useLineDialogs, type LineDialogs } from './use-line-dialogs';

export interface LossLineEditorProps {
  view: ReconciliationView;
  timezone: string;
  /** in review, approved or the approved view: the lines are shown, not edited */
  readOnly?: boolean;
}

/**
 * Loss-line editor (plan 3.5 step 2): automatic candidates with their decision, manual lines with event evidence or an
 * explicit "no event" / "missing code", and one atomic save of the full set. Figures and budgets are the server's;
 * refusals are shown on the line they concern.
 */
export function LossLineEditor({ view, timezone, readOnly = false }: LossLineEditorProps) {
  const editor = useDraftEditor(view);
  return <LossLineEditorContent view={view} timezone={timezone} readOnly={readOnly} editor={editor} />;
}

/** Why "Save lines" cannot save now (owner rule: a disabled button says why); null with nothing in the way. */
function saveBlocker(view: ReconciliationView, editor: DraftEditor): string | null {
  if (!editor.draft.dirty) return 'No unsaved changes.';
  if (editor.draft.pendingManual) return 'Add or cancel the new line first.';
  return view.baseRunId ? null : 'Not calculated yet: recompute first.';
}

/** Add line (grey), Discard and Save lines in the card head (owner P02 D13), each disabled with its reason on hover. */
function HeadActions({ view, editor, dialogs }: { view: ReconciliationView; editor: DraftEditor; dialogs: LineDialogs }) {
  const saveId = useId();
  const addId = useId();
  const save = saveBlocker(view, editor);
  const add = view.slices.length ? null : 'Not calculated yet: recompute first.';
  return (
    <>
      <Button variant="secondary" size="sm" data-testid="add-manual-line" onClick={dialogs.startManual} disabled={add !== null || Boolean(editor.draft.pendingManual)} aria-describedby={add ? addId : undefined}>
        Add line
      </Button>
      <DisabledReason id={addId} reason={add} />
      <DiscardChanges view={view} draft={editor.draft} disabled={!editor.draft.dirty || editor.saving} onDiscard={editor.discard} />
      <Button size="sm" data-testid="save-lines" onClick={() => void editor.save()} disabled={editor.saving || save !== null} aria-describedby={save ? saveId : undefined}>
        {editor.saving ? 'Saving…' : 'Save lines'}
      </Button>
      <DisabledReason id={saveId} reason={save} />
    </>
  );
}

/** The tolerance adjustment lines the submission writes (server figures). */
function ToleranceLines({ view }: { view: ReconciliationView }) {
  const lines = view.lines.filter((l) => l.action === 'tolerance');
  if (lines.length === 0) return null;
  return (
    <p className="text-xs" data-testid="tolerance-line">
      Tolerance adjustment written on submission:{' '}
      {lines.map((l, index) => (
        <span key={l.id}>
          {index > 0 && ', '}
          <Quantity value={l.quantity} uom={l.uom} />
        </span>
      ))}
    </p>
  );
}

/** The new manual line in a small dialog with today's fields (owner P02 D13); it reopens where the draft keeps it. */
function AddLineDialog({ view, timezone, editor, open }: { view: ReconciliationView; timezone: string; editor: DraftEditor; open: boolean }) {
  const pending = editor.draft.pendingManual ?? null;
  // a cancelled entry leaves nothing unsaved behind unless the draft had other edits
  const cancel = () =>
    editor.setDraft((current) => {
      const next = { ...current, pendingManual: null };
      return { ...next, dirty: countDraftChanges(next, view) > 0 };
    });
  return (
    <DialogShell open={open && pending !== null} onOpenChange={(next) => !next && cancel()} title="Add line" size="md" testId="add-line-dialog">
      {pending && (
        <ManualLineForm
          view={view}
          timezone={timezone}
          line={pending}
          inDialog
          onChange={(line) => editor.setDraft((current) => ({ ...current, dirty: true, pendingManual: line }))}
          onCancel={cancel}
          onAdd={(line) => editor.setDraft((s) => ({ ...addManual(s, line), pendingManual: null }))}
        />
      )}
    </DialogShell>
  );
}

export interface LossLineEditorContentProps extends LossLineEditorProps {
  editor: DraftEditor;
  /** the Accounting tab is shown: only then does the kept "Add line" entry open its dialog (default true) */
  active?: boolean;
}

/**
 * "Loss lines" (owner P02 D13): one table of the period's lines, decisions inline, edits and new lines in small dialogs,
 * Save lines / Discard in the head. The period workspace owns the draft so other tabs never reset it.
 */
export function LossLineEditorContent({ view, timezone, readOnly = false, editor, active = true }: LossLineEditorContentProps) {
  const { number } = useNumberFormat();
  const issues = issuesByRow(editor.problem?.issues ?? [], editor.refs);
  const rows = lossLineRows(view, editor.draft, issues);
  const dialogs = useLineDialogs(view, editor, rows);
  const conflict = editor.problem?.kind === 'run_changed' || editor.problem?.kind === 'stale_revision' ? editor.problem : null;
  const unsaved = editor.draft.dirty && !readOnly;
  return (
    <ReportCard
      title="Loss lines"
      testId="loss-line-editor"
      splitHead
      attributes={{ 'data-dirty': String(editor.draft.dirty) }}
      badge={unsaved ? <StatusBadge tone="warning" title="The figures are the last saved state; they are recalculated on save." data-testid="lines-unsaved">Unsaved</StatusBadge> : null}
      actions={readOnly ? undefined : <HeadActions view={view} editor={editor} dialogs={dialogs} />}
    >
      {editor.dropped && editor.dropped.length > 0 && (
        <p className="text-xs text-warning" data-testid="rebase-dropped">
          Rebased on the new run: {plural(editor.dropped.length, 'decision', 'decisions', number)} dropped because their candidate no longer exists.
        </p>
      )}
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-testid="no-candidates">
          No loss lines in this run (no planning rate over the scheduled time, or no loss events).
        </p>
      ) : (
        <LossLinesTable view={view} rows={rows} readOnly={readOnly} onDecision={dialogs.onDecision} onOpen={dialogs.openLine} />
      )}
      <LineIssueList rows={rows} readOnly={readOnly} />
      <ToleranceLines view={view} />
      {editor.problem && !conflict && <EditorProblem problem={editor.problem} />}
      <ConflictDialogs problem={conflict} onRebase={() => void editor.rebase()} onClose={editor.dismissProblem} />
      {!readOnly && <DecisionDialog row={dialogs.decisionRow} onPatch={dialogs.patchDecision} onApply={dialogs.applyDecision} onCancel={dialogs.cancelDecision} />}
      {!readOnly && <AddLineDialog view={view} timezone={timezone} editor={editor} open={active} />}
      <LineDialog view={view} row={dialogs.openRow} timezone={timezone} onRemove={readOnly ? undefined : dialogs.removeLine} onClose={dialogs.closeLine} />
    </ReportCard>
  );
}
