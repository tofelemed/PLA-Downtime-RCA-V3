import { pageNameOf } from '@/features/auth/navigation-items';
import { LOSS_ACCOUNTING_RULES_PATH, sectionNameOf } from '@/features/master-data/components/master-data-sections';
import { PlantRulesSection } from '@/features/plant-policies/plant-rules-section';
import { useScrollToHash } from '@/features/ux-kit/use-scroll-to-hash';
import { CadenceCard } from './cadence/cadence-card';
import { ConfigurationTabPage } from './configuration-tab-page';
import { LossAccountingCard } from './loss-accounting/loss-accounting-card';

/** Setting cards of label/value rows, side by side from 1024 px, the same height in a row (bento); stacked below. */
const GRID_CLASS = 'grid items-stretch gap-4 lg:grid-cols-2 xl:grid-cols-3';

/**
 * Configuration › Loss accounting & valuation › Loss accounting rules (`/setup/loss-accounting`, owner 14 Dec 2026):
 * the entry's title and tabs top right, then the setting cards — loss accounting, the PLA cadence and one card per plant
 * rule with sign-off — each label/value rows with "Propose change" at the end of its head. Each card has an id; an
 * address anchor (`#plant-rule-coverage_gate`) scrolls to it.
 */
export function LossAccountingRulesPage() {
  useScrollToHash();
  return (
    <ConfigurationTabPage title={pageNameOf(LOSS_ACCOUNTING_RULES_PATH)} tabName={sectionNameOf(LOSS_ACCOUNTING_RULES_PATH)}>
      <div className={GRID_CLASS}>
        <LossAccountingCard />
        <CadenceCard />
        <PlantRulesSection />
      </div>
    </ConfigurationTabPage>
  );
}
