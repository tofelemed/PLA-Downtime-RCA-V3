import { describe, expect, it } from 'vitest';
import { planFormHelp } from './plan-form-help';

const textOf = (value: unknown): string => JSON.stringify(value);

describe('planFormHelp (page 35 ruling 3)', () => {
  it('new plan: every part in order under "About plans and versions"', () => {
    const help = planFormHelp('create');
    expect(help.eyebrow).toBe('Plan');
    expect(help.title).toBe('About plans and versions');
    expect(help.sections.map((s) => s.heading)).toEqual(['What saving does', 'Fields', 'Targets', 'Manual shift targets', 'Copying', 'Declared units']);
    expect(textOf(help)).toMatch(/saving a draft clears its generated periods/);
    expect(textOf(help)).toMatch(/cannot approve it/);
  });

  it('version modes: no copying part; what saving does fits the mode', () => {
    for (const mode of ['edit', 'new-version'] as const) {
      const help = planFormHelp(mode);
      expect(help.sections.map((s) => s.heading)).toEqual(['What saving does', 'Fields', 'Targets', 'Manual shift targets', 'Declared units']);
      expect(textOf(help)).toMatch(/saving a draft clears its generated periods/);
    }
    expect(textOf(planFormHelp('new-version'))).toMatch(/stays in force/);
  });

  it('the unit: changeable on a version 1 draft only (UI review 35.11, owner D28)', () => {
    for (const mode of ['create', 'edit', 'new-version'] as const) expect(textOf(planFormHelp(mode))).toMatch(/from version 2 on every version keeps the plan’s unit/);
  });

  it('uses no code words', () => {
    for (const mode of ['create', 'edit', 'new-version'] as const) expect(textOf(planFormHelp(mode))).not.toMatch(/server|slice|header/i);
  });
});
