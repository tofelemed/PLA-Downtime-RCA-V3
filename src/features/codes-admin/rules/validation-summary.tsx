import type { RuleCheckView, RulesSchemaView } from '@/api/v2/types/rules';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

export interface ValidationSummaryProps {
  check: RuleCheckView | undefined;
  checking: boolean;
  /** errors not tied to a row (e.g. "when has 22 conditions") */
  general: string[];
  limits: RulesSchemaView['limits'];
}

/**
 * Live result of `POST /rules/validate` for the current draft (the server's verdict, not the browser's), as one status
 * badge line (page 50 ruling 28); the general errors stay under it.
 */
export function ValidationSummary({ check, checking, general, limits }: ValidationSummaryProps) {
  const { number } = useNumberFormat();
  const state = checking ? 'checking' : !check ? 'idle' : check.valid ? 'valid' : 'invalid';
  return (
    <div className="space-y-1 text-sm" role="status" aria-live="polite" data-testid="rule-validation" data-state={state}>
      {state === 'checking' && <StatusBadge tone="neutral">Checking…</StatusBadge>}
      {state === 'valid' && (
        <StatusBadge tone="success" icon={toneIcon('success')}>
          Valid · {number(check?.conditionCount)} of at most {number(limits.maxConditions)} conditions
        </StatusBadge>
      )}
      {state === 'invalid' && (
        <StatusBadge tone="danger" icon={toneIcon('danger')}>
          Not valid yet: see the marked rows
        </StatusBadge>
      )}
      {general.map((message) => (
        <p key={message} role="alert" className="text-xs text-destructive" data-testid="general-error">
          {message}
        </p>
      ))}
    </div>
  );
}
