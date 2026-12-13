import { LOSS_ACCOUNTING_RULES_PATH, sectionNameOf } from '@/features/master-data/components/master-data-sections';
import { PlantRulesSection } from '@/features/plant-policies/plant-rules-section';
import { Section } from '@/features/ux-kit/page-layout';
import { useScrollToHash } from '@/features/ux-kit/use-scroll-to-hash';
import { CadenceCard } from './cadence/cadence-card';
import { ConfigurationTabPage } from './configuration-tab-page';
import { LossAccountingCard } from './loss-accounting/loss-accounting-card';
import { cadenceHelp, lossAccountingHelp } from './settings-help';

/**
 * Configuration › Loss accounting & valuation › Loss accounting rules (`/setup/loss-accounting`, owner 10 Dec 2026):
 * the plant's rules with sign-off, moved out of Plant settings. Loss accounting first (UI review 62.3: the card with
 * accounting weight, where a proposed version waits), the PLA cadence, then one card per plant rule (tolerance, SLA,
 * coverage gate, …). Each card has an id; an address anchor (`#plant-rule-coverage_gate`) scrolls to it.
 */
export function LossAccountingRulesPage() {
  useScrollToHash();
  return (
    <ConfigurationTabPage title={sectionNameOf(LOSS_ACCOUNTING_RULES_PATH)}>
      <Section framed id="loss-accounting" title="Loss accounting" help={lossAccountingHelp()} attributes={{ 'data-testid': 'plant-loss-accounting' }}>
        <LossAccountingCard />
      </Section>
      <Section framed id="pla-cadence" title="PLA cadence" help={cadenceHelp()} attributes={{ 'data-testid': 'plant-pla-cadence' }}>
        <CadenceCard />
      </Section>
      <PlantRulesSection />
    </ConfigurationTabPage>
  );
}
