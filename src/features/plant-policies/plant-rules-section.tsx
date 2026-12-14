import type { PlantPolicyKind } from '@/api/v2/types/plant-policies';
import { PolicyCard } from './policy-card';

export interface PlantRulesSectionProps {
  /** the rules of one group, in reading order */
  kinds: readonly PlantPolicyKind[];
  /** opt-in: a card's span in the group's bento grid, so the grid has no empty cell */
  spanOf?: (kind: PlantPolicyKind) => string | undefined;
}

/**
 * Loss accounting rules, the plant rules of one group (P6, C01; owner 14 Dec 2026): one card per rule, plant-wide, in
 * reading order. The cards' ids are the anchors the approval inbox links to (`/setup/loss-accounting#plant-rule-<kind>`).
 */
export function PlantRulesSection({ kinds, spanOf }: PlantRulesSectionProps) {
  return (
    <>
      {kinds.map((kind) => (
        <PolicyCard key={kind} kind={kind} unitId={null} className={spanOf?.(kind)} />
      ))}
    </>
  );
}
