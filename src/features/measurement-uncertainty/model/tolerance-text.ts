import type { ToleranceInForceView } from '@/api/v2/types/uncertainty';
import type { NumberFormat } from '@/features/ux-kit/use-number-format';

/** The plant's number formats (`useNumberFormat`), passed in so the words stay a pure model. */
type ToleranceFormat = Pick<NumberFormat, 'text' | 'decimal'>;

/**
 * The unit of an absolute value: the adopted budget's unit of measure, else the unit's own (UI review 38.6, from the
 * read). Empty when neither names one: the figure stands bare, never with a guessed unit.
 */
function uomOf(t: ToleranceInForceView): string {
  return t.justification?.uom ?? t.uom ?? '';
}

/** Where the size came from; null when its budget is gone (the warning says so instead). */
function originOf(t: ToleranceInForceView): string | null {
  if (!t.justification) return 'not from a budget';
  return t.justification.found ? `from ${t.justification.boundary}` : null;
}

/** "absolute 1.000 t · from pellet_outlet", "5 % · not from a budget", "none (zero)": the tolerance's size and origin. */
export function toleranceSizeText(t: ToleranceInForceView, format: ToleranceFormat): string {
  if (t.mode === 'zero') return 'none (zero)';
  const origin = originOf(t);
  const tail = origin ? ` · ${origin}` : '';
  if (t.mode === 'percent') return `${format.text(`${t.value} %`)}${tail}`;
  const uom = uomOf(t);
  return `absolute ${format.decimal(String(t.value), 3)}${uom ? ` ${uom}` : ''}${tail}`;
}

/**
 * Owner D31 (UI review 38.7): an absolute tolerance adopted from a budget that no longer equals that budget's U, or
 * whose budget is gone, warns in words; null otherwise. The server decides both (`found`, `valueMatchesExpandedUncertainty`).
 */
export function staleToleranceText(t: ToleranceInForceView, format: ToleranceFormat): string | null {
  const j = t.justification;
  if (t.mode !== 'absolute' || !j) return null;
  if (!j.found) return 'Its budget no longer exists: set a new tolerance.';
  if (j.valueMatchesExpandedUncertainty) return null;
  const u = j.expandedUncertainty === null ? '' : format.decimal(j.expandedUncertainty, 3);
  const uom = uomOf(t);
  return `No longer matches its budget (U = ${u}${uom ? ` ${uom}` : ''}): adopt the budget again or set a new tolerance.`;
}
