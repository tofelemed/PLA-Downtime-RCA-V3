import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { monthCloseFixture } from '../month-close-test-fixtures';
import { closeStatusHelp, materialityHelp, prerequisitesHelp, signOffsHelp } from './close-help';
import { daysHelp, exceptionsHelp, historyHelp, periodsHelp, proposalsHelp, uncoveredHelp } from './close-list-help';

const headings = (content: CardHelpContent) => content.sections.map((section) => section.heading);
const text = (content: CardHelpContent) => JSON.stringify(content);

describe('month close card helps (page 37 ruling 23)', () => {
  const view = monthCloseFixture();
  const all = [
    prerequisitesHelp(), closeStatusHelp(view, '13 Nov 10:42'), signOffsHelp(view), materialityHelp(view),
    periodsHelp(), daysHelp(), uncoveredHelp(), proposalsHelp(), exceptionsHelp(), historyHelp(),
  ];

  it('one eyebrow and a lower-case "About …" title per card', () => {
    expect(all.map((help) => help.title)).toEqual([
      'About prerequisites', 'About close status', 'About sign-offs', 'About materiality', 'About periods not approved',
      'About days not certified', 'About days without a plan or target', 'About open change proposals',
      'About accounting exceptions', 'About close history',
    ]);
    for (const help of all) expect(help.eyebrow).toBe('Month close');
  });

  it('parts in order', () => {
    expect(headings(prerequisitesHelp())).toEqual(['What it shows', 'The headline', 'Counts', 'Expected periods missing', 'Not in this close', 'Where the counts lead']);
    expect(headings(closeStatusHelp(view, '13 Nov 10:42'))).toEqual(['What it shows', 'States', 'Deadlines', 'Month end', 'Data basis']);
    expect(headings(signOffsHelp(view))).toEqual(['What it shows', 'Who signs', 'Separation of duties', 'Reopen', 'Corrections']);
    expect(headings(materialityHelp(view))).toEqual(['What it shows', 'How it is checked', 'Figures', 'Who reviews', 'Where the lines are']);
  });

  it('keeps the former ⓘ texts word for word', () => {
    const status = closeStatusHelp(view, '13 Nov 10:42');
    expect(status.sections[2].lines?.[0]).toBe("Working days skip Thursday and Friday, the weekend in Plant settings (a month keeps the weekend it was first acted on under), and the plant's holidays.");
    expect(text(status)).toContain('as of 13 Nov 10:42');
    expect(text(signOffsHelp(view))).toContain('Plant management closes the quantities; finance signs off independently and locks the month.');
    expect(text(signOffsHelp(view))).toContain('Propose a correction');
    expect(text(uncoveredHelp())).toContain('Their periods are not counted above and need no approval until a plan covers them.');
    expect(text(exceptionsHelp())).toContain('Fix each one on the screen its link opens.');
  });

  it('UI review 37.2: a period row opens under its unit’s plan; the help names the row of a unit without a plan', () => {
    const period = periodsHelp().sections[1].terms?.find((term) => term.term === 'Period');
    expect(period?.text).toBe('“Open period” opens its page; “This unit has no plan to open the period from · Plans” when its unit has no plan');
    expect(text(periodsHelp())).not.toContain('No approved plan covers this period');
  });

  it('names the policy’s materiality reviewers and the sizes summed', () => {
    expect(text(materialityHelp(view))).toContain('Production accountant');
    expect(text(materialityHelp(view))).toContain('signs ignored');
  });

  it('says no code word', () => {
    for (const help of all) expect(text(help)).not.toMatch(/server|slice|payload|bucket|engine|upsert/i);
  });
});
