import { describe, expect, it } from 'vitest';
import { budgetsHelp } from './budget-help';

describe('measurement uncertainty help (owner 13 Dec 2026: formulas only)', () => {
  it('one section with u_c, U = k·u_c and how U becomes the tolerance', () => {
    const help = budgetsHelp();
    expect(help.sections.map((section) => section.heading)).toEqual(['Formulas']);
    const text = JSON.stringify(help);
    expect(text).toContain('u_c = √');
    expect(text).toContain('U = k·u_c');
    expect(text).toContain('makes U the unit’s absolute tolerance');
  });

  it('says no code word', () => {
    expect(JSON.stringify(budgetsHelp())).not.toMatch(/(^|[^a-z])(server|payload|slice|engine)([^a-z]|$)/i);
  });
});
