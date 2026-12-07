import { describe, expect, it } from 'vitest';
import { APPROVAL_KINDS } from '../approval-kinds';
import { changesHelp, DECISION_EFFECTS, decisionHelp } from './detail-help';

const textOf = (help: ReturnType<typeof decisionHelp>) =>
  help.sections.map((section) => [section.heading, String(section.text ?? ''), ...(section.terms ?? []).map((term) => `${term.term} ${String(term.text)}`)].join(' ')).join(' ');
const NO_CODES = /server|\bkind\b|manager_approver|production_accountant|finance_approver|quality_approver/i;

describe('decisionHelp (page 42 rulings 14, 18)', () => {
  it('says what the decision does for each of the 32 workflows', () => {
    for (const [kind] of APPROVAL_KINDS) {
      expect(DECISION_EFFECTS[kind], kind).toBeTruthy();
      expect(decisionHelp(kind).sections.find((section) => section.heading === 'What your decision does')?.text).toBe(DECISION_EFFECTS[kind]);
    }
  });

  it('has its parts in order, under the page’s own name', () => {
    const help = decisionHelp('flow-route');
    expect(help.eyebrow).toBe('Approval');
    expect(help.title).toBe('About your decision');
    expect(help.sections.map((section) => section.heading)).toEqual(['Who decides', 'Separation of duties', 'What your decision does', 'After deciding']);
  });

  it('an RCA closure keeps one help: the frozen verdict, the thresholds and the reason join the card’s parts (UI review 42.8)', () => {
    const help = decisionHelp('rca-closure');
    expect(help.sections.map((section) => section.heading)).toEqual([
      'Who decides', 'Separation of duties', 'What your decision does', 'Effectiveness', 'Thresholds', 'Reason', 'After deciding',
    ]);
    const text = textOf(help);
    expect(text).toContain('frozen when closure is requested');
    expect(text).toContain('Required to reject the closure');
    expect(DECISION_EFFECTS['rca-closure']).toBe('Approving the closure closes the investigation. Rejecting it sends the investigation back to monitoring with your reason.');
  });

  it('month lock has no requester rule and no self-decision sentence', () => {
    const text = textOf(decisionHelp('month-lock'));
    expect(text).toContain('no requester rule');
    expect(text).not.toMatch(/cannot decide|cannot approve|Self-approved/);
  });

  it('names no server, kind or role code', () => {
    for (const [kind] of APPROVAL_KINDS) expect(textOf(decisionHelp(kind))).not.toMatch(NO_CODES);
    expect(textOf(changesHelp('diff'))).not.toMatch(NO_CODES);
  });
});

describe('changesHelp', () => {
  it('says what the table is read against, and the value rules', () => {
    const help = changesHelp('diff');
    expect(help.title).toBe('About what changes');
    expect(help.sections.map((section) => section.heading)).toEqual(['What it shows', 'The version it replaces', 'Changed', 'Values']);
    expect(textOf(help)).toContain('Not set');
    expect(textOf(changesHelp('full'))).toContain('no approved version before it');
  });

  it('a decided record without a version before it reads as decided, never "needs your approval" (fix round 9)', () => {
    const text = textOf(changesHelp('full', 'flow-route', true));
    expect(text).toContain('Every field of the record as it was decided: the first version, with no version before it.');
    expect(text).not.toMatch(/needs your approval/);
    expect(textOf(changesHelp('full', 'flow-route'))).toContain('needs your approval');
  });

  it('an RCA closure is a request on an existing investigation, never a new record (UI review 42.7)', () => {
    const text = textOf(changesHelp('full', 'rca-closure'));
    expect(text).not.toContain('no approved version before it');
    expect(text).toContain('The investigation as it asks for closure');
    // UI review 42.10: the verdict and the residual risk are stated here, once
    expect(text).toContain('the effectiveness verdict and the residual risk frozen when closure was requested');
  });
});
