import { Button } from '@/features/ux-kit/controls/button';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { Section } from '@/features/ux-kit/page-layout';
import { useDraftEditor, type DraftEditor } from '../hooks/use-draft-editor';
import { lossLinesHelp } from '../model/period-card-help';
import { issuesByRow } from '../model/workflow-errors';
import { CandidateTable } from './candidate-table';
import { ConflictDialogs } from './conflict-dialogs';
import { DiscardChanges } from './discard-changes';
import { EditorProblem } from './editor-problem';
import { ManualLines } from './manual-lines';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { plural } from '@/features/ux-kit/format/plural';

export interface LossLineEditorProps {
  view: ReconciliationView;
  timezone: string;
  /** in review, approved or the approved view: the lines are shown, not edited */
  readOnly?: boolean;
}

/**
 * Loss-line editor (plan 3.5 step 2, replaces the v1 reconcile modal): automatic candidates with
 * provenance and accept / adjust / replace / reject, manual lines with event evidence or an explicit
 * "no event" / "missing code", and one atomic save of the full set. Figures and budgets are the
 * server's; refusals are shown on the line they concern.
 */
export function LossLineEditor({ view, timezone, readOnly = false }: LossLineEditorProps) {
  const editor = useDraftEditor(view);
  return <LossLineEditorContent view={view} timezone={timezone} readOnly={readOnly} editor={editor} />;
}

const TITLE = 'Loss lines (plan ledger)';
const SAVE_REASON_ID = 'save-lines-reason';

/** Why "Save lines" cannot save now (owner rule: disabled says why; page 10 ruling 18); null with nothing in the way. */
function saveBlocker(view: ReconciliationView, editor: DraftEditor): string | null {
  if (editor.draft.pendingManual) return 'Add or cancel the manual line first.';
  return view.baseRunId ? null : 'Not calculated yet: recompute first.';
}

function SaveControls({ view, editor }: { view: ReconciliationView; editor: DraftEditor }) {
  const blocker = saveBlocker(view, editor);
  return (
    <>
      <DiscardChanges view={view} draft={editor.draft} disabled={!editor.draft.dirty || editor.saving} onDiscard={editor.discard} />
      <Button size="sm" data-testid="save-lines" onClick={() => void editor.save()} disabled={!editor.draft.dirty || editor.saving || blocker !== null} aria-describedby={blocker ? SAVE_REASON_ID : undefined}>
        {editor.saving ? 'Saving…' : 'Save lines'}
      </Button>
    </>
  );
}

/**
 * The period workspace owns the draft so secondary sections never reset it; one help button holds the card's rules (D10).
 * A framed card (UI review X20): its title, the save controls and the help in the head.
 */
export function LossLineEditorContent({ view, timezone, readOnly = false, editor }: LossLineEditorProps & { editor: DraftEditor }) {
  const { number } = useNumberFormat();
  const rowIssues = issuesByRow(editor.problem?.issues ?? [], editor.refs);
  const conflict = editor.problem?.kind === 'run_changed' || editor.problem?.kind === 'stale_revision' ? editor.problem : null;
  return (
    <Section framed title={TITLE} headingLevel={3} actions={readOnly ? undefined : <SaveControls view={view} editor={editor} />} help={lossLinesHelp()} attributes={{ 'data-testid': 'loss-line-editor', 'data-dirty': String(editor.draft.dirty) }}>
      <div className="space-y-3">
        {!readOnly && <DisabledReason id={SAVE_REASON_ID} reason={saveBlocker(view, editor)} />}
        {editor.draft.dirty && !readOnly && <p className="text-xs text-warning">Unsaved changes — the figures above are the last saved state; they are recalculated on save.</p>}
        {editor.dropped && editor.dropped.length > 0 && (
          <p className="text-xs text-warning" data-testid="rebase-dropped">
            Rebased on the new run: {plural(editor.dropped.length, 'decision', 'decisions', number)} dropped because their candidate no longer exists.
          </p>
        )}
        <CandidateTable view={view} draft={editor.draft} setDraft={editor.setDraft} issues={rowIssues} readOnly={readOnly} timezone={timezone} />
        <ManualLines view={view} draft={editor.draft} setDraft={editor.setDraft} issues={rowIssues} readOnly={readOnly} timezone={timezone} />
        <ToleranceLines view={view} />
        {editor.problem && !conflict && <EditorProblem problem={editor.problem} />}
        <ConflictDialogs problem={conflict} onRebase={() => void editor.rebase()} onClose={editor.dismissProblem} />
      </div>
    </Section>
  );
}

/** The tolerance adjustment lines the submission writes (server figures). */
function ToleranceLines({ view }: { view: ReconciliationView }) {
  const lines = view.lines.filter((l) => l.action === 'tolerance');
  if (lines.length === 0) return null;
  return (
    <p className="text-xs" data-testid="tolerance-line">
      Tolerance adjustment line(s) written on submission:{' '}
      {lines.map((l, index) => (
        <span key={l.id}>
          {index > 0 && ', '}
          <Quantity value={l.quantity} uom={l.uom} />
        </span>
      ))}
    </p>
  );
}
