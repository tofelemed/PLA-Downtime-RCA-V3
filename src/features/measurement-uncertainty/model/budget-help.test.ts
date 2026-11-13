import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { budgetFormHelp, budgetsHelp } from './budget-help';

const headings = (content: CardHelpContent) => content.sections.map((section) => section.heading);

describe('measurement uncertainty card helps (page 38 ruling 18)', () => {
  it('parts in order, one eyebrow, lower-case titles', () => {
    expect(budgetsHelp()).toMatchObject({ eyebrow: 'Measurement uncertainty', title: 'About uncertainty budgets' });
    expect(headings(budgetsHelp())).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'States', 'From budget to tolerance', 'Who does what', 'Data basis']);
    expect(budgetFormHelp()).toMatchObject({ eyebrow: 'Measurement uncertainty', title: 'About a new budget' });
    expect(headings(budgetFormHelp())).toEqual(['What it records', 'Parts', 'Next']);
  });

  it('says how the figures fit together and where the tolerance shows', () => {
    const text = JSON.stringify(budgetsHelp());
    expect(text).toContain('U = k·u_c');
    expect(text).toContain('do not add to 100 %');
    expect(text).toContain('The unit’s tolerance in force shows on each period’s Reconciliation tab.');
  });

  it('says no code word', () => {
    const codeWord = /(^|[^a-z])(server|payload|slice|engine)([^a-z]|$)/i;
    for (const help of [budgetsHelp(), budgetFormHelp()]) expect(JSON.stringify(help)).not.toMatch(codeWord);
  });
});
