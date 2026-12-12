import type { ReactNode } from 'react';
import type { ApprovalChangeField } from '@/api/v2/types/approvals';
import { formatCurrencyAmount } from '@/features/ux-kit/format/money-format';
import { VerdictBadge } from '@/features/rca/components/verdict-badge';
import { DurationText } from '@/features/ux-kit/duration-text';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat, type NumberFormat } from '@/features/ux-kit/use-number-format';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { formatOperationalDate, useCalendarPreference } from '@/lib/dates';
import { changeDigits, moneyDigits, wordsOf } from './change-format';

interface Formatters {
  pref: ReturnType<typeof useCalendarPreference>;
  numbers: NumberFormat;
  shortDateTime: (iso: string) => string;
}
type Render = (field: ApprovalChangeField, value: string, f: Formatters) => ReactNode;

const withUnit = (text: string, unit: string | null) => <span>{text}{unit && <span className="ml-1 text-muted-foreground">{unit}</span>}</span>;

/** One renderer per server format, so every value reads as it does elsewhere in the app. */
const RENDER: Record<ApprovalChangeField['format'], Render> = {
  quantity: (field, value) => <Quantity value={value} uom={field.unit} fractionDigits={changeDigits(field)} />,
  money: (field, value, f) => withUnit(field.currency ? formatCurrencyAmount(value, field.currency, f.pref.digits, moneyDigits(field)) : f.numbers.decimal(value), field.unit),
  number: (field, value, f) => <span title={value}>{withUnit(f.numbers.decimal(value, changeDigits(field)), field.unit)}</span>,
  instant: (_field, value, f) => <time dateTime={value} title={value}>{f.shortDateTime(value)}</time>,
  date: (_field, value, f) => <span>{formatOperationalDate(value, f.pref)}</span>,
  duration: (_field, value) => <DurationText seconds={value} />,
  boolean: (_field, value) => <span>{value === 'true' ? 'Yes' : 'No'}</span>,
  text: (field, value) => <span className="whitespace-pre-wrap break-words">{wordsOf(value, field.key)}</span>,
};

/**
 * Stored words with their own badge elsewhere in the app: the same word and tone here (UI review 42.9). An RCA closure's
 * verdict is the one frozen when closure was requested, and What changes is the one place that states it (42.10).
 */
const BY_KEY: Readonly<Record<string, (value: string) => ReactNode>> = {
  effectivenessVerdict: (value) => (
    <>
      <VerdictBadge verdict={value} /> <span className="text-muted-foreground">(frozen when closure was requested)</span>
    </>
  ),
};

/**
 * One side of a changed field, formatted like everywhere else (page 41 ruling 14): one digit count per change, the short
 * plant time without the zone (the year outside the current plant year), units, currency, and "Not set" for no value.
 */
export function ChangeValue({ field, value }: { field: ApprovalChangeField; value: string | null }) {
  const { timezone } = usePlantTimezone();
  const pref = useCalendarPreference();
  const numbers = useNumberFormat();
  const { shortDateTime } = useShortForms(timezone);
  if (value === null) return <span className="text-muted-foreground">Not set</span>;
  const own = BY_KEY[field.key];
  if (own) return <>{own(value)}</>;
  return <>{(RENDER[field.format] ?? RENDER.text)(field, value, { pref, numbers, shortDateTime })}</>;
}
