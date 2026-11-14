import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Mapping rule';

/** "About mapping rules" (page 56 rulings 9, 25): what a rule does and what "Save as next version" really keeps. */
export const MAPPING_RULE_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  title: 'About mapping rules',
  sections: [
    { heading: 'What it shows', text: 'Where records of a source land: a unit or an asset, matched by exact id, exact path, pattern or AF binding, in that order.' },
    { heading: 'Changes', text: 'The rule keeps one current form; earlier forms are in the audit log, and a replay of older records uses the rule as it is now.' },
  ],
};

/** "About test resolution": today's ⓘ. */
export const MAPPING_TEST_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  title: 'About test resolution',
  sections: [{ heading: 'What it does', text: 'Resolve a source value against the rules as saved now (exact id → path → pattern → AF binding); nothing is stored. Run it before and after saving a rule.' }],
};
