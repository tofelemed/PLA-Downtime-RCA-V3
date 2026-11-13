import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { COMPONENT_KIND_LABELS, COMPONENT_KINDS, emptyComponent, type ComponentRow } from '../model/budget-form';

interface ComponentsEditorProps {
  rows: ComponentRow[];
  /** rows the components error is about: their fields get the danger border (X24) */
  invalidRows: readonly number[];
  onChange: (rows: ComponentRow[]) => void;
}

const isKind = (value: string): value is ComponentRow['kind'] => (COMPONENT_KINDS as readonly string[]).includes(value);

/**
 * The budget's input quantities (page 38 ruling 14): kind, name, standard uncertainty u and sensitivity c (1 when
 * empty), 40 px controls; "Remove" on the last component says why it is disabled.
 */
export function ComponentsEditor({ rows, invalidRows, onChange }: ComponentsEditorProps) {
  const reasonId = useId();
  const update = (index: number, patch: Partial<ComponentRow>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const last = rows.length === 1;
  return (
    <div className="space-y-2" data-testid="budget-components">
      {rows.map((row, index) => {
        const invalid = invalidRows.includes(index) || undefined;
        return (
          <div key={index} className="grid gap-2 sm:grid-cols-[11rem_minmax(0,1fr)_8rem_7rem_auto]" data-testid="budget-component">
            <select aria-label="Kind" className={FORM_SELECT_CLASS} value={row.kind} onChange={(e) => isKind(e.target.value) && update(index, { kind: e.target.value })}>
              {COMPONENT_KINDS.map((kind) => <option key={kind} value={kind}>{COMPONENT_KIND_LABELS[kind]}</option>)}
            </select>
            <Input aria-label="Name" aria-invalid={invalid && !row.label.trim()} placeholder="e.g. FT-101 totalizer" maxLength={200} value={row.label} onChange={(e) => update(index, { label: e.target.value })} />
            <DecimalInput aria-label="Standard uncertainty" aria-invalid={invalid && row.standardUncertainty === null} placeholder="u" value={row.standardUncertainty} onChange={(v) => update(index, { standardUncertainty: v })} />
            <DecimalInput aria-label="Sensitivity" placeholder="c = 1" allowNegative value={row.sensitivity} onChange={(v) => update(index, { sensitivity: v })} />
            <Button type="button" size="sm" variant="ghost" className="h-10" disabled={last} aria-describedby={last ? reasonId : undefined} onClick={() => onChange(rows.filter((_, i) => i !== index))}>
              Remove
            </Button>
          </div>
        );
      })}
      <DisabledReason id={reasonId} reason={last ? 'A budget needs at least one component.' : null} />
      <Button type="button" size="sm" variant="outline" onClick={() => onChange([...rows, emptyComponent()])} data-testid="budget-add-component">
        Add component
      </Button>
    </div>
  );
}
