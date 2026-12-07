import { Link } from 'react-router-dom';
import { V2ApiError } from '@/api/v2/errors';
import { Button } from '@/components/ui/button';

const PLANT_RULE_CARDS = new Set(['month_close', 'reconciliation_sla', 'coverage_gate', 'reconciliation_tolerance', 'oee_policy', 'rca_policy', 'work_reminders']);

/** Where a rule that is not configured is signed off: its Plant rules card, else Plant settings (owner N4). */
function plantRuleHref(error: unknown): string | null {
  if (!(error instanceof V2ApiError) || error.code !== 'POLICY_NOT_APPROVED') return null;
  const kind = error.details?.kind;
  return typeof kind === 'string' && PLANT_RULE_CARDS.has(kind) ? `/admin?tab=settings#plant-rule-${kind}` : '/admin?tab=settings';
}

/** "Open Plant settings" under a 422 POLICY_NOT_APPROVED answer; nothing for any other failure. */
export function PlantRuleLink({ error }: { error: unknown }) {
  const href = plantRuleHref(error);
  if (!href) return null;
  return (
    <Button variant="outline" size="sm" asChild>
      <Link to={href} data-testid="plant-rule-link">
        Open Plant settings
      </Link>
    </Button>
  );
}
