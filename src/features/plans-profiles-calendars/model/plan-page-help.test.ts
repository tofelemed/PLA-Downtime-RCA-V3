import { describe, expect, it } from 'vitest';
import { planApprovalHelp, planHistoryHelp, planPeriodsHelp, planVersionHelp } from './plan-page-help';

const textOf = (value: unknown): string => JSON.stringify(value);
const headings = (help: { sections: readonly { heading: string }[] }) => help.sections.map((section) => section.heading);

describe('plan page help (page 34 rulings 4, 9–12, 14, Ask 34.4)', () => {
  it('version: "About plan versions" with the frozen rule and the declared target source', () => {
    const help = planVersionHelp();
    expect(help.eyebrow).toBe('Plan');
    expect(help.title).toBe('About plan versions');
    expect(headings(help)).toEqual(['What a version is', 'States', 'Facts', 'Products', 'Scenario', 'Declared units']);
    expect(textOf(help)).toMatch(/Approved and superseded versions never change/);
    expect(textOf(help)).toMatch(/its end excluded/);
    expect(textOf(help)).toMatch(/empty bounds mean the whole window/);
  });

  it('periods: the sustained-capacity sentence only on a declared unit', () => {
    expect(headings(planPeriodsHelp({ declared: false }))).toEqual(['What it does', 'Preview columns', 'Plan target check', 'Warnings']);
    expect(headings(planPeriodsHelp({ declared: true }))).toEqual(['What it does', 'Preview columns', 'Plan target check', 'Warnings', 'Declared unit']);
    expect(textOf(planPeriodsHelp({ declared: false }))).not.toMatch(/Declared accounting does not use/);
    expect(textOf(planPeriodsHelp({ declared: true }))).toMatch(/Declared accounting does not use the sustained capacity/);
  });

  it('approval: the replace hint only while the reason is not kept apart', () => {
    expect(headings(planApprovalHelp({ approvalReasonKept: true }))).toEqual(['Steps', 'Separation of duties', 'What approval does', 'Approval reason']);
    expect(textOf(planApprovalHelp({ approvalReasonKept: false }))).toMatch(/replaces the change reason/);
    expect(textOf(planApprovalHelp({ approvalReasonKept: true }))).not.toMatch(/replaces the change reason/);
    expect(textOf(planApprovalHelp({ approvalReasonKept: true }))).toMatch(/kept apart from the author’s change reason/);
  });

  it('history: what it shows and each column', () => {
    const help = planHistoryHelp();
    expect(help.title).toBe('About the version history');
    expect(headings(help)).toEqual(['What it shows', 'Columns']);
    expect(textOf(help)).toMatch(/Approval reason/);
    // UI review 34.12 / 34.14: the open version's words and the content rule
    expect(textOf(help)).toMatch(/Not yet.{1,2} on an open version/);
    expect(textOf(help)).toMatch(/the version in force it replaces once approved/);
    expect(textOf(help)).toMatch(/only the plan target/);
  });

  it('version: the band marks the version in force, never the latest (UI review 34.13)', () => {
    expect(textOf(planVersionHelp())).toMatch(/The approved version is in force/);
    expect(textOf(planVersionHelp())).not.toMatch(/current version/);
  });

  it('uses no code words', () => {
    const all = [planVersionHelp(), planPeriodsHelp({ declared: true }), planApprovalHelp({ approvalReasonKept: false }), planHistoryHelp()];
    for (const help of all) expect(textOf(help)).not.toMatch(/server|slice|header|worker/i);
  });
});
