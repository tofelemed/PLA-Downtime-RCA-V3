import { useId } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { COMPONENT_KIND_LABELS, type ComponentRow, type CorrelationRow } from '../model/budget-form';

interface CorrelationsEditorProps {
  rows: CorrelationRow[];
  components: ComponentRow[];
  /** rows the correlations error is about: their fields get the danger border (X24) */
  invalidRows: readonly number[];
  onChange: (rows: CorrelationRow[]) => void;
}

/**
 * Optional correlation coefficients r between two components (page 38 ruling 14), 40 px controls; "Add correlation"
 * says why it is disabled while there is only one component.
 */
export function CorrelationsEditor({ rows, components, invalidRows, onChange }: CorrelationsEditorProps) {
  const reasonId = useId();
  const update = (index: number, patch: Partial<CorrelationRow>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const name = (i: number) => components[i]?.label.trim() || `${COMPONENT_KIND_LABELS[components[i]?.kind ?? 'meter']} ${i + 1}`;
  const choose = (value: number, onPick: (n: number) => void, label: string, invalid?: boolean) => (
    <select aria-label={label} aria-invalid={invalid} className={FORM_SELECT_CLASS} value={value} onChange={(e) => onPick(Number(e.target.value))}>
      {components.map((_, i) => <option key={i} value={i}>{name(i)}</option>)}
    </select>
  );
  const single = components.length < 2;
  return (
    <div className="space-y-2" data-testid="budget-correlations">
      {rows.map((row, index) => {
        const invalid = invalidRows.includes(index);
        return (
          <div key={index} className="grid gap-2 sm:grid-cols-[16rem_16rem_7rem_auto]">
            {choose(row.a, (a) => update(index, { a }), 'First component', (invalid && row.a === row.b) || undefined)}
            {choose(row.b, (b) => update(index, { b }), 'Second component', (invalid && row.a === row.b) || undefined)}
            <DecimalInput aria-label="Correlation coefficient" aria-invalid={(invalid && row.coefficient === null) || undefined} placeholder="r" allowNegative value={row.coefficient} onChange={(v) => update(index, { coefficient: v })} />
            <Button type="button" size="sm" variant="ghost" className="self-end justify-self-start" onClick={() => onChange(rows.filter((_, i) => i !== index))}>
              Remove
            </Button>
          </div>
        );
      })}
      <Button type="button" size="sm" variant="secondary" disabled={single} aria-describedby={single ? reasonId : undefined} onClick={() => onChange([...rows, { a: 0, b: 1, coefficient: null }])}>
        Add correlation
      </Button>
      <DisabledReason id={reasonId} reason={single ? 'Add a second component first.' : null} />
    </div>
  );
}
