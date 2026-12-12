import { useEffect, useId, useState, type MutableRefObject } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Textarea } from '@/components/ui/textarea';
import { RcaErrorAlert } from '@/features/rca/components/rca-error-alert';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FormField } from '@/features/ux-kit/form-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { Section } from '@/features/ux-kit/page-layout';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { cn } from '@/lib/utils';
import { useCreateRcaPolicy, type RcaPolicyInput, type RcaPolicyVersion } from './rca-policy-api';
import { draftErrors, draftOf, inputOf, type RcaPolicyDraft } from './rca-policy-draft';
import { newVersionHelp } from './rca-policy-help';
import { rulesDraftOf, rulesErrors, rulesInputOf, type RcaRulesDraft } from './rca-policy-rules-draft';
import { RcaPolicyRulesFields } from './rca-policy-rules-fields';
import { OverrideFields, TriggerFields, type SetDraft } from './rca-policy-trigger-fields';

const APPLIES = 'It applies once a second manager approves it, to new and running events; earlier recommendations stay as they were.';

/** The card's head line: where the version applies, and from when (rulings 8, 10). */
function scopeLine(scope: PolicyScope): string {
  if (!scope.unitId) return `A version for the whole plant. ${APPLIES}`;
  return `A version for ${scope.name} only; the plant-wide version stays for the other units. ${APPLIES}`;
}

export interface PolicyScope {
  /** null = the whole plant */
  unitId: string | null;
  /** the band's words for it ("Whole plant", the unit's name) */
  name: string;
}

/** The typed values, prefilled from the version in force, their messages and the request they make (null while one is wrong). */
function usePolicyDraft(current: RcaPolicyVersion, unitId: string | null) {
  const [start] = useState(() => ({ draft: draftOf(current), rules: rulesDraftOf(current) }));
  const [draft, setDraft] = useState<RcaPolicyDraft>(start.draft);
  const [rules, setRules] = useState<RcaRulesDraft>(start.rules);
  const set: SetDraft = (key, value) => setDraft((old) => ({ ...old, [key]: value }));
  const setRule = <K extends keyof RcaRulesDraft>(key: K, value: RcaRulesDraft[K]) => setRules((old) => ({ ...old, [key]: value }));
  const triggers = inputOf(draft, unitId);
  const ruleInput = rulesInputOf(rules, current);
  const input: RcaPolicyInput | null = triggers && ruleInput ? { ...triggers, ...ruleInput } : null;
  const changed = (paused: readonly boolean[]) => hasUnsavedChanges({ draft, rules }, start, paused);
  return { draft, rules, set, setRule, input, changed, errors: draftErrors(draft), ruleErrors: rulesErrors(rules) };
}

/** "Send for approval", the one primary button; while a value is out of range it stays focusable and says why (ruling 13). */
function SaveRow({ blocked, pending }: { blocked: boolean; pending: boolean }) {
  const reasonId = useId();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-3">
      <Button type="submit" disabled={pending} className={cn(blocked && 'cursor-not-allowed opacity-50')} aria-disabled={blocked || undefined} aria-describedby={blocked ? reasonId : undefined}>
        {pending ? 'Sending…' : 'Send for approval'}
      </Button>
      <DisabledReason id={reasonId} reason={blocked ? 'Correct the marked fields first.' : null} />
    </div>
  );
}

export interface RcaPolicyFormProps {
  current: RcaPolicyVersion;
  scope: PolicyScope;
  /** set to the form's leave question, which the page asks before it changes the band's scope (ruling 14) */
  guard: MutableRefObject<(() => Promise<boolean>) | null>;
  /** the saved draft; the page opens In force with its pending versions (ruling 15, C02) */
  onSaved: (version: RcaPolicyVersion) => void;
}

/**
 * New version (rulings 10–15): one titleless card with its scope line, the titled parts in today's field order and one
 * primary button. Prefilled from the version in force; a message under every out-of-range field; the shared leave
 * prompt while values differ from where it started. The request is today's (`RcaPolicyInput`).
 */
export function RcaPolicyForm({ current, scope, guard, onSaved }: RcaPolicyFormProps) {
  const create = useCreateRcaPolicy();
  const form = usePolicyDraft(current, scope.unitId);
  const [saved, setSaved] = useState(false);
  const { confirmLeave } = useUnsavedChangesGuard(form.changed([create.isPending, saved]));
  useEffect(() => {
    guard.current = confirmLeave;
    return () => {
      guard.current = null;
    };
  }, [guard, confirmLeave]);
  const submit = () => {
    if (!form.input || create.isPending) return;
    void create.submit(form.input).then((version) => {
      setSaved(true);
      onSaved(version);
    }, () => undefined);
  };
  return (
    <Section framed titleHidden title="New version" help={newVersionHelp(Boolean(scope.unitId))} description={scopeLine(scope)}>
      <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }} data-testid="rca-policy-form">
        <FormPart title="Triggers">
          <TriggerFields draft={form.draft} set={form.set} errors={form.errors} />
        </FormPart>
        <FormPart title="Critical assets and money limit">
          <OverrideFields draft={form.draft} set={form.set} errors={form.errors} />
        </FormPart>
        <RcaPolicyRulesFields draft={form.rules} set={form.setRule} errors={form.ruleErrors} />
        {/* UI review 32.7: the field's label says "Why this change (optional)"; its part keeps the rule, not the title (as page 35) */}
        <FormPart>
          <FormField id="rca-notes" label="Why this change (optional)" className="sm:col-span-2">
            <Textarea id="rca-notes" maxLength={2000} value={form.draft.notes} onChange={(e) => form.set('notes', e.target.value)} />
          </FormField>
        </FormPart>
        {create.error ? <RcaErrorAlert error={create.error} /> : null}
        <SaveRow blocked={!form.input} pending={create.isPending} />
      </form>
    </Section>
  );
}
