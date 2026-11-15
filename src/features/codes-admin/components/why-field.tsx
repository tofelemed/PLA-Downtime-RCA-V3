import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

/** The server's limit for an activation, restore or retire reason (`RuleV2ReasonDto`, `RuleV2RollbackDto`). */
export const WHY_MAX = 500;

/** Where an activation's or a restore's reason is kept. */
const VERSION_HISTORY = 'kept in the version history';

export interface WhyFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** where the reason is kept, after the counter (default: the version history; a retire keeps it with the rule) */
  keptIn?: string;
}

/**
 * The optional "Why" of an activation, a restore (page 50 Ask 50.3, owner D24) or a retire (owner D35): at most 500
 * characters with a counter that says where it is kept; left empty, nothing is sent.
 */
export function WhyField({ value, onChange, keptIn = VERSION_HISTORY }: WhyFieldProps) {
  const id = useId();
  const counterId = useId();
  const { number } = useNumberFormat();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>Why (optional)</Label>
      <Textarea id={id} rows={3} maxLength={WHY_MAX} value={value} onChange={(event) => onChange(event.target.value)} aria-describedby={counterId} data-testid="why-field" />
      <p id={counterId} className="text-xs text-muted-foreground">
        {number(value.length)} of {number(WHY_MAX)} characters · {keptIn}
      </p>
    </div>
  );
}
