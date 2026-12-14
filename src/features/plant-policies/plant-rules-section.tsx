import { PLANT_RULE_ORDER } from './model/policy-kinds';
import { PolicyCard } from './policy-card';

/**
 * Loss accounting rules, the plant rules (P6, C01): one card per rule, plant-wide, in reading order. The cards' ids are the
 * anchors the approval inbox links to (`/admin?tab=settings#plant-rule-<kind>`, sent on to Loss accounting rules).
 */
export function PlantRulesSection() {
  return (
    <>
      {PLANT_RULE_ORDER.map((kind) => (
        <PolicyCard key={kind} kind={kind} unitId={null} />
      ))}
    </>
  );
}
