import type { PeriodSliceView } from '@/api/v2/types/periods';
import type { FieldVocabulary } from '@/features/ux-kit/errors';
import { formatDate, formatShortDateTime, formatTime, type DateDisplayOptions } from '@/lib/dates';
import type { AdjustmentProposal } from '../hooks/use-adjustment-commands';
import { ADJUSTMENT_BASIS_LABELS, ADJUSTMENT_KIND_LABELS } from './actuals-labels';

/** What the user types on "Propose adjustment"; times are UTC instants from the date-time inputs. */
export interface AdjustmentFormValues {
  sliceId: string;
  kind: AdjustmentProposal['kind'];
  quantity: string | null;
  basis: AdjustmentProposal['basis'];
  reason: string;
  evidenceRef: string;
  windowFrom: string | null;
  windowTo: string | null;
}

export type AdjustmentErrors = Partial<Record<keyof AdjustmentFormValues, string>>;

export const emptyAdjustment = (sliceId: string): AdjustmentFormValues => ({
  sliceId,
  kind: 'good',
  quantity: null,
  basis: 'measured',
  reason: '',
  evidenceRef: '',
  windowFrom: null,
  windowTo: null,
});

const ZERO = /^[-+]?0*(\.0*)?$/;

/**
 * The request shape the API checks first (required fields, a non-zero signed quantity, a half-open
 * measurement window); whether the slice is active, in scope and the window inside it is the server's.
 */
export function validateAdjustment(values: AdjustmentFormValues): AdjustmentErrors {
  const errors: AdjustmentErrors = {};
  if (!values.sliceId) errors.sliceId = 'Choose the product';
  if (!values.quantity || ZERO.test(values.quantity)) errors.quantity = 'Enter the correction, e.g. -5 (not zero)';
  if (!values.reason.trim()) errors.reason = 'Enter a reason';
  if (!values.evidenceRef.trim()) errors.evidenceRef = 'Enter the evidence, e.g. the weighbridge ticket';
  if (Boolean(values.windowFrom) !== Boolean(values.windowTo)) errors.windowTo = 'Enter both ends of the measurement window, or neither';
  if (values.windowFrom && values.windowTo && values.windowTo <= values.windowFrom) errors.windowTo = 'The end must be after the start';
  return errors;
}

/** The API body: exactly the declared fields (the server refuses undeclared ones). */
export function adjustmentBody(values: AdjustmentFormValues): AdjustmentProposal {
  return {
    sliceId: values.sliceId,
    kind: values.kind,
    quantity: values.quantity as string,
    basis: values.basis,
    reason: values.reason.trim(),
    evidenceRef: values.evidenceRef.trim(),
    ...(values.windowFrom && values.windowTo ? { windowFrom: values.windowFrom, windowTo: values.windowTo } : {}),
  };
}

/** The part of a period's product slice the form reads: its product and its time in the period. */
export type AdjustableSlice = Pick<PeriodSliceView, 'id' | 'productId' | 'windowFrom' | 'windowTo'>;

export interface ProductOption {
  value: string;
  label: string;
}

/**
 * "29 Oct 00:00 – 30 Oct 00:00": the product's time in the period on the plant clock, the end's date only when it
 * differs from the start's ("29 Oct 00:00 – 14:00"); formatted, never shifted (page 11 ruling 9).
 */
export function sliceWindowText(slice: AdjustableSlice, display: DateDisplayOptions): string {
  const sameDay = formatDate(slice.windowFrom, display) === formatDate(slice.windowTo, display);
  const end = sameDay ? formatTime(slice.windowTo, display) : formatShortDateTime(slice.windowTo, display);
  return `${formatShortDateTime(slice.windowFrom, display)} – ${end}`;
}

/**
 * The Product choices (page 11 ruling 8): the product's name only, the unit stands once in "Change (t)"; with more
 * than one product part each adds its time ("HDPE grade A · 00:00 – 14:00"), so a product that comes back reads apart.
 */
export function productOptions(slices: readonly AdjustableSlice[], nameOf: (id: string) => string, display: DateDisplayOptions): ProductOption[] {
  if (slices.length <= 1) return slices.map((s) => ({ value: s.id, label: nameOf(s.productId) }));
  return slices.map((s) => ({ value: s.id, label: `${nameOf(s.productId)} · ${formatTime(s.windowFrom, display)} – ${formatTime(s.windowTo, display)}` }));
}

/** Why "Propose adjustment" cannot run: the period has no product to correct (page 11 ruling 10). */
export function noProductReason(slices: readonly unknown[]): string | null {
  return slices.length === 0 ? 'No product in this period to adjust.' : null;
}

/** Back to the period page at the new row: its anchor in "Actuals adjustments" (page 11 ruling 12). */
export function returnHref(back: string, adjustmentId: string): string {
  return `${back}#adjustment-${adjustmentId}`;
}

/** The form's words for each field the server may refuse (page 11 ruling 11): never "Evidence ref" or "Window from". */
export const ADJUSTMENT_FIELDS: FieldVocabulary = {
  sliceId: { label: 'Product' },
  kind: { label: 'Corrects', values: ADJUSTMENT_KIND_LABELS },
  quantity: { label: 'Change' },
  basis: { label: 'Basis', values: ADJUSTMENT_BASIS_LABELS },
  reason: { label: 'Reason' },
  evidenceRef: { label: 'Evidence' },
  windowFrom: { label: 'Measured from' },
  windowTo: { label: 'Measured to' },
};
