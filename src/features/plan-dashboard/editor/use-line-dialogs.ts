import { useState } from 'react';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import type { DraftEditor } from '../hooks/use-draft-editor';
import { removeManual, setDecision, type CandidateDecision, type DecisionAction } from '../model/draft-lines';
import type { LossLineRow } from './loss-line-rows';

type CandidateRow = Extract<LossLineRow, { type: 'candidate' }>;

interface DecisionEdit {
  autoKey: string;
  /** the row's decision before the dialog opened: Cancel puts it back */
  previous: CandidateDecision | null;
  /** whether the draft had unsaved changes before: a cancelled dialog leaves nothing unsaved behind */
  wasDirty: boolean;
}

/** The empty manual line "Add line" starts (the first product part, availability, no evidence yet). */
const newManualLine = (view: ReconciliationView) => ({ sliceId: view.slices[0]?.sliceId ?? '', kind: 'availability' as const, quantity: null, eventIds: [], missingEvent: false, missingCode: false });

/**
 * The Loss lines card's dialogs (owner P02 D13) over the one draft: a decision chosen inline goes into the draft at once;
 * Adjust / Replace / Reject then open their dialog, whose Cancel restores the earlier decision. "Add line" keeps its
 * entry in the draft (`pendingManual`), so it survives a tab change. A row opens its own dialog.
 */
export function useLineDialogs(view: ReconciliationView, editor: DraftEditor, rows: LossLineRow[]) {
  const [edit, setEdit] = useState<DecisionEdit | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const decide = (autoKey: string, decision: CandidateDecision | null) => editor.setDraft((s) => setDecision(s, autoKey, decision));
  const editing = (edit && rows.find((r): r is CandidateRow => r.type === 'candidate' && r.candidate.autoKey === edit.autoKey)) || null;
  return {
    decisionRow: editing,
    openRow: rows.find((r) => r.key === openKey) ?? null,
    onDecision: (row: CandidateRow, action: DecisionAction | null) => {
      decide(row.candidate.autoKey, action ? { action } : null);
      if (action && action !== 'accept') setEdit({ autoKey: row.candidate.autoKey, previous: row.decision, wasDirty: editor.draft.dirty });
    },
    patchDecision: (fields: Partial<CandidateDecision>) => {
      if (editing?.decision) decide(editing.candidate.autoKey, { ...editing.decision, ...fields });
    },
    applyDecision: () => setEdit(null),
    cancelDecision: () => {
      if (edit) editor.setDraft((s) => ({ ...setDecision(s, edit.autoKey, edit.previous), dirty: edit.wasDirty }));
      setEdit(null);
    },
    openLine: (row: LossLineRow) => setOpenKey(row.key),
    closeLine: () => setOpenKey(null),
    removeLine: (uid: string) => {
      editor.setDraft((s) => removeManual(s, uid));
      setOpenKey(null);
    },
    startManual: () => editor.setDraft((current) => ({ ...current, dirty: true, pendingManual: newManualLine(view) })),
  };
}

export type LineDialogs = ReturnType<typeof useLineDialogs>;
