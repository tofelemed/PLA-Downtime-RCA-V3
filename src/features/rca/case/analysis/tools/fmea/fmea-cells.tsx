import { Input } from '@/features/ux-kit/controls/input';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { StatusIcon } from '@/lib/icons';
import type { CauseScore } from './fmea-model';

const SCORES = Array.from({ length: 10 }, (_, i) => String(i + 1));

export interface FmeaValueProps<T> {
  /** names the control (the column and the row, e.g. "Severity of effect 1") */
  label: string;
  value: T;
  readOnly: boolean;
  onChange: (value: T) => void;
}

/** Free text of a row: an input named by its column and row while editable, the words when read-only. */
export function TextValue({ label, value, readOnly, maxLength, onChange }: FmeaValueProps<string> & { maxLength?: number }) {
  if (readOnly) return value ? <>{value}</> : <span className="text-muted-foreground">—</span>;
  return <Input aria-label={label} className="min-w-[10rem]" value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />;
}

/** A 1–10 rating; empty stays empty ("Not rated"), never a neutral default. */
export function ScoreValue({ label, value, readOnly, onChange }: FmeaValueProps<number | null>) {
  const { number } = useNumberFormat();
  if (readOnly) return value === null ? <span className="text-muted-foreground">Not rated</span> : <>{number(value)}</>;
  return (
    <select aria-label={label} className="h-8 w-20 rounded-md border bg-background px-2 text-right text-[13px] max-md:h-10" value={value === null ? '' : String(value)} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}>
      <option value="">Not rated</option>
      {SCORES.map((score) => (
        <option key={score} value={score}>
          {score}
        </option>
      ))}
    </select>
  );
}

/** The assessment in words, then "Needs action" as a warning badge with its glyph (page 19 ruling 29). */
export function AssessmentValue({ status }: { status: CauseScore }) {
  const { text } = useNumberFormat();
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {status.text && text(status.text)}
      {status.needsAction && (
        <StatusBadge tone="warning" icon={StatusIcon.warning}>
          Needs action
        </StatusBadge>
      )}
    </span>
  );
}
