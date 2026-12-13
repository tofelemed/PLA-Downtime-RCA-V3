import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { monthCloseFixture } from '../month-close-test-fixtures';
import { closeStepsHelp, deadlinesHelp, materialityHelp, prerequisitesHelp } from './close-help';
import { daysHelp, periodsHelp, uncoveredHelp } from './close-list-help';

const text = (content: CardHelpContent) => JSON.stringify(content);

describe('month close card helps (owner decision 1, 13 Dec 2026: rules and formulas only)', () => {
  const view = monthCloseFixture();
  const all = [closeStepsHelp(), prerequisitesHelp(), deadlinesHelp(view), materialityHelp(), periodsHelp(), daysHelp(), uncoveredHelp()];

  it('one eyebrow and a lower-case "About …" title per card', () => {
    expect(all.map((help) => help.title)).toEqual([
      'About close steps', 'About prerequisites', 'About deadlines', 'About materiality', 'About periods not approved',
      'About days not certified', 'About days without a plan or target',
    ]);
    for (const help of all) expect(help.eyebrow).toBe('Month close');
  });

  it('a rule or formula in at most two short parts, no "What it shows" documentation', () => {
    for (const help of all) {
      expect(help.sections.length).toBeLessThanOrEqual(2);
      expect(help.sections.every((section) => ['Rule', 'Formula', 'Order'].includes(section.heading))).toBe(true);
    }
  });

  it('states the policy figures: working days, the weekend and the materiality threshold rule', () => {
    expect(text(deadlinesHelp(view))).toContain('Quantities by working day 3, finance sign-off by working day 5 after the month ends. Working days skip Thursday and Friday');
    expect(text(materialityHelp())).toContain('Σ |adjustment lines| per unit of measure ≥ threshold');
    expect(text(materialityHelp())).not.toMatch(/Reviewer|Production accountant/);
    expect(text(closeStepsHelp())).toContain('SuperAdmin may sign both');
  });

  it('says no code word', () => {
    for (const help of all) expect(text(help)).not.toMatch(/server|slice|payload|bucket|engine|upsert/i);
  });
});
