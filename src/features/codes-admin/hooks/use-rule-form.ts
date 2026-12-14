import { useMemo, useState } from 'react';
import { V2ApiError } from '@/api/v2/errors';
import { useChangeRule, useCreateRule, useRuleCheck, type RuleCreateBody } from '@/api/v2/queries/rules';
import type { RulesSchemaView, RuleView } from '@/api/v2/types/rules';
import { useDebouncedValue } from '@/features/ux-kit/use-debounced-value';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { definitionOf, draftOf, emptyDraft, errorsByRow, type RuleDraft } from '../model/rule-form';
import { useReferenceOptions } from './use-reference-options';
import { useRuleDraft } from './use-rule-draft';

/** The draft a form starts from: a new rule's empty one, else the waiting draft or the version in force. */
function initialDraft(rule: RuleView | null): RuleDraft {
  if (!rule) return emptyDraft();
  const definition = rule.draft?.definition ?? rule.activeDefinition;
  const base = { kind: rule.kind, name: rule.name, description: rule.description ?? '', priority: String(rule.priority) };
  return definition ? draftOf(base, definition) : { ...emptyDraft(rule.kind), ...base };
}

/** The same calls as the one-page builder: a new rule is created as a draft, an existing one gets its draft changed (If-Match). */
function useRuleWrite(rule: RuleView | null) {
  const create = useCreateRule();
  const change = useChangeRule();
  const [saved, setSaved] = useState<RuleView | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const save = async (body: RuleCreateBody) => {
    setFailure(null);
    try {
      const view = rule
        ? await change.submit({ rule, body: { name: body.name, description: body.description, priority: body.priority, definition: body.definition } })
        : await create.submit(body);
      setSaved(view);
    } catch (error) {
      setFailure(error);
    }
  };
  return { save, saved, failure, pending: create.isPending || change.isPending, clearFailure: () => setFailure(null), clearSaved: () => setSaved(null) };
}

/**
 * State of the rule step form (owner 14 Dec 2026): the draft, the server's live check on it (the save's own validation,
 * the field errors placed on their rows; untouched rows stay quiet until a save is tried), and the save itself. The
 * browser never evaluates a rule.
 */
export function useRuleForm(rule: RuleView | null, schema: RulesSchemaView) {
  const initial = useMemo(() => initialDraft(rule), [rule]);
  const state = useRuleDraft(() => initial);
  const [baseline, setBaseline] = useState<RuleDraft>(initial);
  const [attempted, setAttempted] = useState(false);
  const write = useRuleWrite(rule);
  const references = useReferenceOptions();
  const definition = useMemo(() => definitionOf(state.draft, schema), [state.draft, schema]);
  const checked = useRuleCheck(state.draft.kind, useDebouncedValue(definition, 400));
  const failure = write.failure;
  const errors = useMemo(
    () => errorsByRow(state.draft, checked.data?.fieldErrors ?? (failure instanceof V2ApiError ? failure.fieldErrors : []), { revealUntouched: attempted }),
    [state.draft, checked.data, failure, attempted],
  );
  const { confirmLeave } = useUnsavedChangesGuard(hasUnsavedChanges(state.draft, baseline, [write.pending, write.saved !== null]));
  const save = () => {
    setAttempted(true);
    const { draft } = state;
    return write.save({ kind: draft.kind, name: draft.name.trim(), description: draft.description.trim() || null, priority: Number(draft.priority) || 0, definition });
  };
  const startOver = () => {
    const fresh = emptyDraft();
    state.replace(fresh);
    setBaseline(fresh);
    setAttempted(false);
    write.clearSaved();
  };
  return { state, references, checked, errors, write, save, startOver, confirmLeave };
}

export type RuleFormState = ReturnType<typeof useRuleForm>;
