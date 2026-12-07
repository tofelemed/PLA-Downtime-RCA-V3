/** The distinct code libraries of spec §3.2 (NFR01: every one is per tenant, never global). */
export const CODE_LIBRARIES = ['reason', 'impact', 'oee'] as const;
export type CodeLibraryKind = (typeof CODE_LIBRARIES)[number];

export const CODE_MAPPING_RULE_KINDS = [
  'reason_to_oee',
  'reason_to_schedule_class',
  'reason_to_impact',
  'impact_to_valuation',
] as const;
export type CodeMappingRuleKind = (typeof CODE_MAPPING_RULE_KINDS)[number];
