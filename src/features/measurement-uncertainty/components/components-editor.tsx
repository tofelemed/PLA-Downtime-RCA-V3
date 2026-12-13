import { useId, type ReactNode } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { COMPONENT_KIND_LABELS, COMPONENT_KINDS, emptyComponent, type ComponentRow } from '../model/budget-form';

interface ComponentsEditorProps {
  rows: ComponentRow[];
  /** the budget's unit of measure, named in the u heading ("Standard uncertainty u (t)") */
  uom: string;
  /** rows the components error is about: their fields get the danger border (X24) */
  invalidRows: readonly number[];
  onChange: (rows: ComponentRow[]) => void;
}

/** One column plan for the heading row and every component row, so each heading sits over its field (Remove last). */
const ROW_GRID = 'sm:grid-cols-[13rem_16rem_10rem_7rem_auto]';

interface Headings {
  kind: string;
  label: string;
  u: string;
  /** the u heading's hover: what a standard uncertainty is (the form shows no hint under it) */
  uTitle: string;
  c: string;
}

/** The read-only table's names for the columns (UI review 38.10), u with the budget's unit when it has one. */
function headingsOf(uom: string): Headings {
  const unit = uom.trim();
  return { kind: 'Kind', label: 'Component', u: unit ? `Standard uncertainty u (${unit})` : 'Standard uncertainty u', uTitle: `Standard uncertainty is one standard deviation, in ${unit || 'the budget unit'}`, c: 'Sensitivity c' };
}

/** From 640 px: one heading row in the form's label look; the fields keep their own labels for assistive tech. */
function HeadingRow({ headings }: { headings: Headings }) {
  return (
    <div aria-hidden="true" className={`hidden gap-2 text-sm font-medium leading-none sm:grid ${ROW_GRID}`} data-testid="budget-component-head">
      <span>{headings.kind}</span>
      <span>{headings.label}</span>
      <span title={headings.uTitle}>{headings.u}</span>
      <span>{headings.c}</span>
      <span />
    </div>
  );
}

/** A field with its label above it below 640 px; from 640 px the label is read only, the heading row shows it. */
function RowField({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-1 sm:space-y-0">
      <Label htmlFor={id} className="sm:sr-only">
        {label}
      </Label>
      {children}
    </div>
  );
}

interface ComponentFieldsProps {
  row: ComponentRow;
  idBase: string;
  headings: Headings;
  invalid: true | undefined;
  update: (patch: Partial<ComponentRow>) => void;
}

const isKind = (value: string): value is ComponentRow['kind'] => (COMPONENT_KINDS as readonly string[]).includes(value);

/** Kind, name, u and c of one component; the placeholders are examples only, never the field's name. */
function ComponentFields({ row, idBase, headings, invalid, update }: ComponentFieldsProps) {
  return (
    <>
      <RowField id={`${idBase}-kind`} label={headings.kind}>
        <select id={`${idBase}-kind`} className={FORM_SELECT_CLASS} value={row.kind} onChange={(e) => isKind(e.target.value) && update({ kind: e.target.value })}>
          {COMPONENT_KINDS.map((kind) => <option key={kind} value={kind}>{COMPONENT_KIND_LABELS[kind]}</option>)}
        </select>
      </RowField>
      <RowField id={`${idBase}-label`} label={headings.label}>
        <Input id={`${idBase}-label`} aria-invalid={invalid && !row.label.trim()} placeholder="e.g. FT-101 totalizer" maxLength={200} value={row.label} onChange={(e) => update({ label: e.target.value })} />
      </RowField>
      <RowField id={`${idBase}-u`} label={headings.u}>
        <DecimalInput id={`${idBase}-u`} aria-invalid={invalid && row.standardUncertainty === null} value={row.standardUncertainty} onChange={(v) => update({ standardUncertainty: v })} />
      </RowField>
      <RowField id={`${idBase}-c`} label={headings.c}>
        <DecimalInput id={`${idBase}-c`} placeholder="1" allowNegative value={row.sensitivity} onChange={(v) => update({ sensitivity: v })} />
      </RowField>
    </>
  );
}

/**
 * The budget's input quantities (page 38 ruling 14): kind, name, standard uncertainty u and sensitivity c (1 when
 * empty), 40 px controls, under one heading row from 640 px and with a label over each field below it (UI review
 * 38.10); "Remove" on the last component says why it is disabled.
 */
export function ComponentsEditor({ rows, uom, invalidRows, onChange }: ComponentsEditorProps) {
  const baseId = useId();
  const reasonId = `${baseId}-remove-reason`;
  const headings = headingsOf(uom);
  const update = (index: number, patch: Partial<ComponentRow>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const last = rows.length === 1;
  return (
    <div className="space-y-2" data-testid="budget-components">
      <HeadingRow headings={headings} />
      {rows.map((row, index) => (
        <div key={index} className={`grid gap-2 ${ROW_GRID}`} data-testid="budget-component">
          <ComponentFields row={row} idBase={`${baseId}-${index}`} headings={headings} invalid={invalidRows.includes(index) || undefined} update={(patch) => update(index, patch)} />
          <Button type="button" size="sm" variant="ghost" className="self-end justify-self-start" disabled={last} aria-describedby={last ? reasonId : undefined} onClick={() => onChange(rows.filter((_, i) => i !== index))}>
            Remove
          </Button>
        </div>
      ))}
      <DisabledReason id={reasonId} reason={last ? 'A budget needs at least one component.' : null} />
      <Button type="button" size="sm" variant="secondary" onClick={() => onChange([...rows, emptyComponent()])} data-testid="budget-add-component">
        Add component
      </Button>
    </div>
  );
}
