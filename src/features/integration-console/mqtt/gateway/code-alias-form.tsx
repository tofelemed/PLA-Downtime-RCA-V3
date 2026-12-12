import { useState } from 'react';
import { useCreateCodeAlias } from '@/api/v2/queries/gateway';
import type { CodeAliasField } from '@/api/v2/types/gateway';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { ConsoleRefusal } from '../../components/console-refusal';
import { Field } from '../../components/field';
import { NativeSelect } from '../../components/native-select';
import { CODE_FIELD_LABELS } from '../model/gateway-labels';
import { useAliasTargets } from './use-alias-targets';

const FIELD_OPTIONS = (Object.keys(CODE_FIELD_LABELS) as CodeAliasField[]).map((field) => ({ value: field, label: CODE_FIELD_LABELS[field] }));

function TargetControl({ field, value, onChange }: { field: CodeAliasField; value: string; onChange: (value: string) => void }) {
  const targets = useAliasTargets(field);
  if (!targets.options) return <Input id="alias-target" value={value} onChange={(event) => onChange(event.target.value)} />;
  return (
    <NativeSelect
      id="alias-target"
      size="form"
      value={value}
      placeholder={targets.isLoading ? 'Loading codes…' : 'Choose a code'}
      disabled={targets.isLoading}
      options={targets.options}
      onChange={onChange}
    />
  );
}

/**
 * One new alias (writers): the code the gateway sends, and the plant code it stands for. Later messages and a replay
 * of a quarantined one use it (bind EXT1 → Extruder1, then replay the unknown unit item).
 */
export function CodeAliasForm({ connectionId }: { connectionId: string }) {
  const [field, setField] = useState<CodeAliasField>('unit');
  const [sourceCode, setSourceCode] = useState('');
  const [targetCode, setTargetCode] = useState('');
  const create = useCreateCodeAlias(connectionId);
  const pickField = (next: string) => {
    setField(next as CodeAliasField);
    setTargetCode('');
  };
  const add = async () => {
    await create.submit({ field, sourceCode: sourceCode.trim(), targetCode: targetCode.trim() });
    setSourceCode('');
    setTargetCode('');
  };
  const ready = sourceCode.trim() !== '' && targetCode.trim() !== '' && !create.isPending;
  return (
    <div className="space-y-3" data-testid="code-alias-form">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field id="alias-field" label="Field">
          <NativeSelect id="alias-field" size="form" value={field} options={FIELD_OPTIONS} onChange={pickField} />
        </Field>
        <Field id="alias-source" label="Gateway code" hint="As the gateway sends it; matched ignoring case.">
          <Input id="alias-source" className="font-mono" value={sourceCode} onChange={(event) => setSourceCode(event.target.value)} />
        </Field>
        <Field id="alias-target" label="Traverse Forge code" hint={field === 'shift' ? 'The shift name of the plant calendar.' : undefined}>
          <TargetControl field={field} value={targetCode} onChange={setTargetCode} />
        </Field>
      </div>
      <Button onClick={() => void add().catch(() => null)} disabled={!ready}>
        Add alias
      </Button>
      <ConsoleRefusal error={create.error} />
    </div>
  );
}
