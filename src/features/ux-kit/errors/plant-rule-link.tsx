import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { useCrumbReach } from '../page-layout/crumb-reach';
import { isPolicyNotApproved } from './policy-not-approved';

const PLANT_SETTINGS = '/admin?tab=settings';
const PLANT_RULE_CARDS = new Set(['month_close', 'reconciliation_sla', 'coverage_gate', 'reconciliation_tolerance', 'oee_policy', 'rca_policy', 'work_reminders']);
/** The rules signed off outside the Plant rules cards, and the page that holds each. */
const RULE_PAGES: Record<string, { href: string; label: string }> = {
  loss_accounting: { href: `${PLANT_SETTINGS}#loss-accounting`, label: 'Open Plant settings' },
  source_authority: { href: '/connectivity/source-authority', label: 'Open Source priority' },
  valuation_basis: { href: '/finance?tab=policies', label: 'Open Valuation' },
};

/** Where a rule that is not configured is signed off (owner N4): its Plant rules card, its own page, else Plant settings. */
function plantRuleTarget(error: unknown): { href: string; label: string } | null {
  if (!isPolicyNotApproved(error)) return null;
  const kind = typeof error.details?.kind === 'string' ? error.details.kind : '';
  if (PLANT_RULE_CARDS.has(kind)) return { href: `${PLANT_SETTINGS}#plant-rule-${kind}`, label: 'Open Plant settings' };
  return RULE_PAGES[kind] ?? { href: PLANT_SETTINGS, label: 'Open Plant settings' };
}

/** A link to where the rule is signed off, under a 422 POLICY_NOT_APPROVED answer; nothing for any other failure or a page the user cannot open. */
export function PlantRuleLink({ error }: { error: unknown }) {
  const reach = useCrumbReach();
  const target = plantRuleTarget(error);
  if (!target || !reach(target.href)) return null;
  return (
    <Button variant="outline" size="sm" asChild>
      <Link to={target.href} data-testid="plant-rule-link">
        {target.label}
      </Link>
    </Button>
  );
}
