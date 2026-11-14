import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

/** The server's limit for an activation or restore reason (`RuleV2ReasonDto`, `RuleV2RollbackDto`). */
export const WHY_MAX = 500;

/**
 * The optional "Why" of an activation or a restore (page 50 Ask 50.3, owner D24): kept in the version history, at most
 * 500 characters with a counter; left empty, nothing is sent.
 */
export function WhyField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  const counterId = useId();
  const { number } = useNumberFormat();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>Why (optional)</Label>
      <Textarea id={id} rows={3} maxLength={WHY_MAX} value={value} onChange={(event) => onChange(event.target.value)} aria-describedby={counterId} data-testid="why-field" />
      <p id={counterId} className="text-xs text-muted-foreground">
        {number(value.length)} of {number(WHY_MAX)} characters · kept in the version history
      </p>
    </div>
  );
}
