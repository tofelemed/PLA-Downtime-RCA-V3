import { Section } from '@/features/ux-kit/page-layout';
import { policyHelp } from './model/policy-help';
import { PLANT_RULE_ORDER, POLICY_KINDS } from './model/policy-kinds';
import { PolicyCard } from './policy-card';

/**
 * Loss accounting rules, the plant rules (P6, C01): one card per rule, plant-wide, in reading order. The cards' ids are the
 * anchors the approval inbox links to (`/admin?tab=settings#plant-rule-<kind>`, sent on to Loss accounting rules).
 */
export function PlantRulesSection() {
  return (
    <>
      {PLANT_RULE_ORDER.map((kind) => (
        <Section key={kind} framed id={`plant-rule-${kind}`} title={POLICY_KINDS[kind].label} help={policyHelp(kind)} attributes={{ 'data-testid': `plant-rule-${kind}` }}>
          <PolicyCard kind={kind} unitId={null} />
        </Section>
      ))}
    </>
  );
}
