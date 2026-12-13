import type { ReactNode } from 'react';
import type { UncertaintyResultView } from '@/api/v2/types/uncertainty';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { budgetDay, budgetInstant } from '../model/budget-dates';
import { COMPONENT_KIND_LABELS, type BudgetFormValues } from '../model/budget-form';
import { useBudgetDateContext } from './use-budget-date-context';

export interface BudgetReviewProps {
  values: BudgetFormValues;
  /** the server's preview, when Compute was used on the Result step */
  result: UncertaintyResultView | null;
  timezone: string;
}

interface Fact {
  label: string;
  value: ReactNode;
}

/** A negative figure with a true minus (U+2212). */
const minus = (text: string) => text.replace(/^-/, '−');

/** "FT-101 (Meter / totalizer): u 0.3, c 1" per component, as entered. */
function useComponentLines(values: BudgetFormValues): string[] {
  const format = useNumberFormat();
  const name = (index: number) => values.components[index]?.label.trim() || `Component ${index + 1}`;
  const components = values.components.map((c, i) => `${name(i)} (${COMPONENT_KIND_LABELS[c.kind] ?? c.kind}): u ${format.text(c.standardUncertainty ?? '')}, c ${minus(format.text(c.sensitivity ?? '1'))}`);
  const correlations = values.correlations.map((r) => `${name(r.a)} and ${name(r.b)}, r = ${minus(format.text(r.coefficient ?? ''))}`);
  return [...components, ...correlations.map((line) => `Correlated: ${line}`)];
}

/** What "Propose budget" sends, as entered, in short "label: value" facts; U only when the server computed it. */
export function BudgetReview({ values, result, timezone }: BudgetReviewProps) {
  const ctx = useBudgetDateContext(timezone);
  const format = useNumberFormat();
  const lines = useComponentLines(values);
  const facts: Fact[] = [
    { label: 'Boundary', value: values.boundary.trim() },
    { label: 'Unit of measure', value: values.uom.trim() },
    { label: 'Coverage factor k', value: format.text(values.coverageFactor ?? '2') },
    ...(result ? [{ label: 'Expanded uncertainty U', value: <Quantity value={result.expandedUncertainty} uom={values.uom} fractionDigits={3} /> }] : []),
    { label: 'Calibration evidence', value: values.calibrationRef.trim() },
    ...(values.evidenceRef.trim() ? [{ label: 'Further evidence', value: values.evidenceRef.trim() }] : []),
    ...(values.effectiveFrom ? [{ label: 'Takes effect', value: budgetInstant(values.effectiveFrom, ctx) }] : []),
    ...(values.reviewDueAt ? [{ label: 'Next review', value: budgetDay(values.reviewDueAt, ctx) }] : []),
    ...(values.notes.trim() ? [{ label: 'Note', value: values.notes.trim() }] : []),
  ];
  return (
    <div className="space-y-3 text-sm" data-testid="budget-review">
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {facts.map((fact) => (
          <div key={fact.label} className="flex min-w-0 gap-1.5">
            <dt className="shrink-0 text-muted-foreground">{fact.label}:</dt>
            <dd className="min-w-0 [overflow-wrap:anywhere]">{fact.value}</dd>
          </div>
        ))}
      </dl>
      <ul className="space-y-0.5" aria-label="Components">
        {lines.map((line, index) => <li key={index}>{line}</li>)}
      </ul>
    </div>
  );
}
