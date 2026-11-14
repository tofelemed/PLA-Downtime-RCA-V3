import { describe, expect, it } from 'vitest';
import { planListHelp } from './plan-list-help';

const textOf = (value: unknown): string => JSON.stringify(value);

describe('planListHelp (page 33 ruling 9)', () => {
  it('has its parts in order under the eyebrow "Plans"', () => {
    const help = planListHelp({ inForceKnown: true });
    expect(help.eyebrow).toBe('Plans');
    expect(help.title).toBe('About the plan list');
    expect(help.sections.map((section) => section.heading)).toEqual(['What it shows', 'Columns', 'Versions and states', 'What a plan is used for', 'Who can change plans']);
  });

  it('names the order, the page size and the excluded window end', () => {
    const text = textOf(planListHelp({ inForceKnown: true }));
    expect(text).toMatch(/with its latest version, newest window first, 20 per page/);
    expect(text).toMatch(/20 per page/);
    expect(text).toMatch(/its end excluded/);
  });

  it('says an earlier approved version stays in force only while the list cannot name it', () => {
    expect(textOf(planListHelp({ inForceKnown: false }))).toMatch(/an earlier approved version stays in force/);
    expect(textOf(planListHelp({ inForceKnown: true }))).not.toMatch(/an earlier approved version stays in force/);
    expect(textOf(planListHelp({ inForceKnown: true }))).toMatch(/in force/);
  });

  it('names the declared target source and who changes plans', () => {
    const text = textOf(planListHelp({ inForceKnown: true }));
    expect(text).toMatch(/OT system/);
    expect(text).toMatch(/never a version they drafted/);
  });

  it('uses no code words', () => {
    for (const inForceKnown of [true, false]) {
      expect(textOf(planListHelp({ inForceKnown }))).not.toMatch(/server|slice|header|versioned/i);
    }
  });
});
