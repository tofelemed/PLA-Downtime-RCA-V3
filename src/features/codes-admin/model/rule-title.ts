import type { RuleView } from '@/api/v2/types/rules';

/** What the card shows (page 50 ruling 27): the waiting draft, the version in force, or a retired rule. */
export function definitionTitle(rule: Pick<RuleView, 'state' | 'draft' | 'activeVersion'> | null): string {
  if (rule?.state === 'retired') return 'Retired';
  if (!rule || rule.draft || rule.activeVersion === null) return 'Draft (not in force)';
  return `Version ${rule.activeVersion} (in force)`;
}
