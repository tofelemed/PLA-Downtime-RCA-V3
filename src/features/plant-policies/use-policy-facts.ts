import { useCallback } from 'react';
import type { PlantPolicyKind } from '@/api/v2/types/plant-policies';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { type Body, roundTo } from './model/policy-body';
import { policyFacts, type PolicyFact } from './model/policy-facts';

/** A rule body as facts, numbers in the plant's digits as stored (no padding: 12 h, 0.5 %). */
export function usePolicyFacts(kind: PlantPolicyKind): (body: Body) => PolicyFact[] {
  const { text } = useNumberFormat();
  return useCallback((body: Body) => policyFacts(kind, body, (value) => text(String(roundTo(value, 6)))), [kind, text]);
}
