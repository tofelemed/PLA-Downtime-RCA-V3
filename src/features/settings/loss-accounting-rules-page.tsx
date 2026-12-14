import { Navigate, useLocation } from 'react-router-dom';
import type { PlantPolicyKind } from '@/api/v2/types/plant-policies';
import { pageNameOf } from '@/features/auth/navigation-items';
import { LOSS_ACCOUNTING_RULES_PATH, RCA_TRIGGERS_PATH, sectionNameOf } from '@/features/master-data/components/master-data-sections';
import { ACCOUNTING_RULES, CLOSE_RULES } from '@/features/plant-policies/model/policy-kinds';
import { PlantRulesSection } from '@/features/plant-policies/plant-rules-section';
import { useScrollToHash } from '@/features/ux-kit/use-scroll-to-hash';
import { CadenceCard } from './cadence/cadence-card';
import { ConfigurationTabPage } from './configuration-tab-page';
import { LossAccountingCard } from './loss-accounting/loss-accounting-card';
import { RCA_RULE_ANCHOR } from './plant-settings-target';
import { RuleGroup } from './rule-group';

/**
 * The last card of a group takes the rest of its row, so the bento grid (two columns from 1024 px, three from 1280 px)
 * has no empty cell: of five cards the fifth spans two columns at both widths; of three the third spans two only on two.
 */
const lastSpan = (kinds: readonly PlantPolicyKind[], span: string) => (kind: PlantPolicyKind) => (kind === kinds[kinds.length - 1] ? span : undefined);
const ACCOUNTING_SPAN = lastSpan(ACCOUNTING_RULES, 'lg:col-span-2');
const CLOSE_SPAN = lastSpan(CLOSE_RULES, 'lg:col-span-2 xl:col-span-1');

/**
 * Configuration › Loss accounting & valuation › Loss accounting rules (`/setup/loss-accounting`, owner 14 Dec 2026):
 * the entry's title and tabs top right, then two groups of setting cards — Accounting (loss accounting, PLA cadence,
 * tolerance and coding gates, coverage gate, OEE rules) and Close & follow-up (month close, reconciliation deadlines,
 * work reminders) — each card its rules as label/value rows, its version as one badge in the head. Each card has an id;
 * an address anchor (`#plant-rule-coverage_gate`) scrolls to it. RCA triggers live on the RCA library's page: their
 * old anchor here (`#plant-rule-rca_policy`) opens it.
 */
export function LossAccountingRulesPage() {
  useScrollToHash();
  const { hash } = useLocation();
  if (hash === RCA_RULE_ANCHOR) return <Navigate replace to={RCA_TRIGGERS_PATH} />;
  return (
    <ConfigurationTabPage title={pageNameOf(LOSS_ACCOUNTING_RULES_PATH)} tabName={sectionNameOf(LOSS_ACCOUNTING_RULES_PATH)}>
      <RuleGroup title="Accounting" testId="rule-group-accounting">
        <LossAccountingCard />
        <CadenceCard />
        <PlantRulesSection kinds={ACCOUNTING_RULES} spanOf={ACCOUNTING_SPAN} />
      </RuleGroup>
      <RuleGroup title="Close & follow-up" testId="rule-group-close">
        <PlantRulesSection kinds={CLOSE_RULES} spanOf={CLOSE_SPAN} />
      </RuleGroup>
    </ConfigurationTabPage>
  );
}
