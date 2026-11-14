import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { CAUSES_INFO, CREATE_INFO, codeDetailsHelp, codeVersionsHelp, effectHelp, libraryHelp, mappingsHelp, VERSIONS_INFO } from './codes-help';
import { ruleDefinitionHelp, ruleListHelp, ruleVersionsHelp, RULE_KIND_EFFECT, RULES_INFO, SIMULATION_INFO, simulationHelp } from './rules-help';

const textOf = (help: CardHelpContent) =>
  help.sections
    .flatMap((section) => [section.heading, String(section.text ?? ''), ...(section.lines ?? []).map(String), ...(section.terms ?? []).flatMap((term) => [term.term, String(term.text)])])
    .join(' ');

const ALL: CardHelpContent[] = [
  libraryHelp('reason-codes'),
  libraryHelp('impact-codes'),
  codeDetailsHelp('reason-codes'),
  mappingsHelp(),
  effectHelp(),
  codeVersionsHelp('reason-codes'),
  ruleListHelp(),
  ruleDefinitionHelp(),
  simulationHelp(),
  ruleVersionsHelp(),
];

// Page 50 ruling 9: one help per card, today's ⓘ sentences word for word, no code words
describe('page 50 helps', () => {
  it('keep today\'s sentences word for word', () => {
    expect(CAUSES_INFO).toBe('Root causes for investigations are kept in RCA library › Cause library.');
    expect(VERSIONS_INFO).toBe('Each save is the next version of the mapping; earlier versions stay for past events.');
    expect(CREATE_INFO).toBe('Codes are live as soon as they are created. Every later change is a new version.');
    expect(RULES_INFO).toBe('A rule is saved as a draft and applies only after a second person activates it. Every change is kept as a version.');
    expect(textOf(libraryHelp('reason-codes'))).toContain(CAUSES_INFO);
    expect(textOf(mappingsHelp())).toContain(VERSIONS_INFO);
    expect(textOf(ruleListHelp())).toContain(RULES_INFO);
    expect(textOf(simulationHelp())).toContain(SIMULATION_INFO);
  });

  it('the library help parts run in order and carry the precedence', () => {
    const help = libraryHelp('reason-codes');
    expect(help.eyebrow).toBe('Configuration');
    expect(help.title).toBe('About reason codes');
    expect(help.sections.map((section) => section.heading)).toEqual(['What it shows', 'What a reason code does', 'Which default applies', 'The other libraries', 'Changes', 'Root causes']);
    expect(textOf(help)).toContain('a default mapping in force');
  });

  it('object page helps read under the page\'s own name (C-1)', () => {
    expect(codeDetailsHelp('impact-codes').eyebrow).toBe('Impact code');
    expect(ruleDefinitionHelp().eyebrow).toBe('Rule');
  });

  it('says "Not applied yet" for exactly the two kinds nothing applies (Ask 50.4)', () => {
    expect(Object.entries(RULE_KIND_EFFECT).filter(([, text]) => text.includes('Not applied yet')).map(([kind]) => kind).sort()).toEqual(['status_derivation', 'validation']);
    expect(textOf(ruleListHelp())).toContain('Status label (display)');
  });

  it('never says server, upsert or payload', () => {
    for (const help of ALL) expect(textOf(help)).not.toMatch(/server|upsert|payload/i);
  });
});
