import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { CREATE_INFO, mappingsHelp, PRECEDENCE_LINES } from './codes-help';
import { ruleDefinitionHelp, RULES_INFO } from './rules-help';

const textOf = (help: CardHelpContent) =>
  help.sections
    .flatMap((section) => [section.heading, String(section.text ?? ''), ...(section.lines ?? []).map(String), ...(section.terms ?? []).flatMap((term) => [term.term, String(term.text)])])
    .join(' ');

// Owner 14 Dec 2026: a "?" only where a hard rule is needed — which default wins, and how a rule takes effect
describe('Codes & failures helps', () => {
  it('keep the rules word for word', () => {
    expect(CREATE_INFO).toBe('Codes are live as soon as they are created. Every later change is a new version.');
    expect(RULES_INFO).toBe('A rule is saved as a draft and applies only after a second person activates it. Every change is kept as a version.');
    expect(textOf(ruleDefinitionHelp())).toContain(RULES_INFO);
  });

  it('the default mappings help is the precedence only', () => {
    expect(mappingsHelp().sections).toHaveLength(1);
    for (const line of PRECEDENCE_LINES) expect(mappingsHelp().sections[0].lines).toContain(line);
  });

  it('never says server, upsert or payload', () => {
    for (const help of [mappingsHelp(), ruleDefinitionHelp()]) expect(textOf(help)).not.toMatch(/server|upsert|payload/i);
  });
});
