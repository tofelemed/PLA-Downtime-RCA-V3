import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { LOSS_ACCOUNTING_RULES_PATH, RCA_TRIGGERS_PATH } from '@/features/master-data/components/master-data-sections';
import { useCrumbReach } from '../page-layout/crumb-reach';
import { isPolicyNotApproved } from './policy-not-approved';

const RULES_LABEL = 'Open Loss accounting rules';
const PLANT_RULE_CARDS = new Set(['month_close', 'reconciliation_sla', 'coverage_gate', 'reconciliation_tolerance', 'oee_policy', 'work_reminders']);
/** The rules signed off outside the Plant rules cards, and the page that holds each (RCA triggers: the RCA library, owner 14 Dec 2026). */
const RULE_PAGES: Record<string, { href: string; label: string }> = {
  rca_policy: { href: RCA_TRIGGERS_PATH, label: 'Open RCA triggers' },
  loss_accounting: { href: `${LOSS_ACCOUNTING_RULES_PATH}#loss-accounting`, label: RULES_LABEL },
  valuation_basis: { href: '/finance?tab=policies', label: 'Open Valuation' },
};
/** Rules with no page any more (Source priority, owner 12 Dec 2026): no link. */
const NO_PAGE = new Set(['source_authority']);

/**
 * Where a rule that is not configured is signed off (owner N4): its card on Loss accounting rules (Configuration › Loss
 * accounting & valuation since 10 Dec 2026), its own page, else Loss accounting rules.
 */
function plantRuleTarget(error: unknown): { href: string; label: string } | null {
  if (!isPolicyNotApproved(error)) return null;
  const kind = typeof error.details?.kind === 'string' ? error.details.kind : '';
  if (NO_PAGE.has(kind)) return null;
  if (PLANT_RULE_CARDS.has(kind)) return { href: `${LOSS_ACCOUNTING_RULES_PATH}#plant-rule-${kind}`, label: RULES_LABEL };
  return RULE_PAGES[kind] ?? { href: LOSS_ACCOUNTING_RULES_PATH, label: RULES_LABEL };
}

const pathOf = (href: string) => href.split(/[?#]/)[0];

/**
 * A link to where the rule is signed off, under a 422 POLICY_NOT_APPROVED answer; nothing for any other failure, a page
 * the user cannot open, or the page the user is on (B3: the link would only reload it).
 */
export function PlantRuleLink({ error }: { error: unknown }) {
  const reach = useCrumbReach();
  const { pathname } = useLocation();
  const target = plantRuleTarget(error);
  if (!target || !reach(target.href) || pathOf(target.href) === pathname) return null;
  return (
    <Button variant="outline" size="sm" asChild>
      <Link to={target.href} data-testid="plant-rule-link">
        {target.label}
      </Link>
    </Button>
  );
}
