import { useState } from 'react';
import { useCodeList, useCreateCodeMappingRule } from '@/api/v2/queries/codes-admin';
import type { CodeMappingRuleKind } from '@/api/v2/types/codes-admin';
import { Button } from '@/features/ux-kit/controls/button';
import { Field } from '@/features/integration-console/components/field';
import { NativeSelect } from '@/features/integration-console/components/native-select';
import { CODE_MAPPING_RULE_KIND_LABELS } from '@/features/ux-kit/labels';
import { OEE_COMPONENT_LABELS, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels/event-labels';
import { useCodesSaveFeedback } from '../hooks/use-codes-save-feedback';
import { OEE_COMPONENTS, SCHEDULE_CLASSES } from '../model/code-fields';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

const REASON_MAPPING_KINDS: readonly CodeMappingRuleKind[] = ['reason_to_schedule_class', 'reason_to_oee', 'reason_to_impact'];

const KIND_OPTIONS = REASON_MAPPING_KINDS.map((value) => ({ value, label: CODE_MAPPING_RULE_KIND_LABELS[value] }));

function useTargets(kind: CodeMappingRuleKind) {
  const impacts = useCodeList('impact-codes', {});
  if (kind === 'reason_to_impact') return impacts.items.filter((entry) => entry.active).map((entry) => ({ value: entry.id, label: codeNameLabel(entry) }));
  if (kind === 'reason_to_oee') return OEE_COMPONENTS.map((value) => ({ value, label: OEE_COMPONENT_LABELS[value] }));
  return SCHEDULE_CLASSES.map((value) => ({ value, label: SCHEDULE_CLASS_LABELS[value] }));
}

export interface MappingRuleFormProps {
  reasonId: string;
  /** the version was saved (the "+ Add mapping" dialog closes) */
  onSaved?: () => void;
  /** in the dialog: Cancel left of the primary button */
  onCancel?: () => void;
}

/**
 * A new version of one default mapping of the reason code (older versions stay unchanged). A small edit
 * whose new version appears in the table, so it ends in a toast; a refusal is the red alert on top.
 */
export function MappingRuleForm({ reasonId, onSaved, onCancel }: MappingRuleFormProps) {
  const create = useCreateCodeMappingRule();
  const feedback = useCodesSaveFeedback();
  const [kind, setKind] = useState<CodeMappingRuleKind>('reason_to_schedule_class');
  const [target, setTarget] = useState('');
  const targets = useTargets(kind);
  const save = () =>
    feedback
      .run(
        () => create.submit(kind === 'reason_to_impact' ? { ruleKind: kind, sourceCodeId: reasonId, targetCodeId: target } : { ruleKind: kind, sourceCodeId: reasonId, targetValue: target }),
        'Default mapping saved as the next version',
      )
      .then(() => {
        setTarget((current) => (current === target ? '' : current));
        onSaved?.();
      })
      .catch(() => undefined);
  return (
    <div className="space-y-3">
      {feedback.alert}
      <Field id="mr-kind" label="Mapping">
        <NativeSelect size="form" id="mr-kind" testId="mr-kind" value={kind} onChange={(value) => { setKind(value as CodeMappingRuleKind); setTarget(''); }} options={KIND_OPTIONS} />
      </Field>
      <Field id="mr-target" label="Default">
        <NativeSelect size="form" id="mr-target" testId="mr-target" value={target} onChange={setTarget} placeholder="Choose…" options={targets} />
      </Field>
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button onClick={save} disabled={!target || create.isPending} data-testid="mr-save">
          Save as next version
        </Button>
      </div>
    </div>
  );
}
