import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { approvalHelp, codingHelp, dayHelp, deadlinesHelp, restatementHelp, valueHelp } from './review-card-help';

const headings = (content: CardHelpContent) => content.sections.map((s) => s.heading);
const MODEL_WORDS = /\b(server|slices?|buckets?|numerators?|denominators?|engines?)\b/i;

describe('card help of Review & close and Value (page 10 rulings 21, 22)', () => {
  it('approval: the submit checks and the separation of duties', () => {
    const help = approvalHelp();
    expect(help.title).toBe('About the approval');
    expect(headings(help)).toEqual(['What it shows', 'Submit for approval', 'Approve and reject', 'Separation of duties', 'Reopen for revision']);
    expect(JSON.stringify(help)).toContain('Submitting checks codes, unaccounted quantity, tolerance and coverage; unsaved line changes are not submitted.');
  });

  it('coding: the words of the regime, the gate rules and the lists it opens', () => {
    expect(codingHelp(false).title).toBe('About stop coding');
    expect(codingHelp(true).title).toBe('About production loss coding');
    expect(headings(codingHelp(false))).toEqual(['What it shows', 'Submission gate', 'Verification', 'Where the counts lead']);
    expect(JSON.stringify(codingHelp(true))).toMatch(/production loss event/);
    expect(JSON.stringify(codingHelp(false))).toMatch(/began before the period/);
  });

  it('deadlines: the SLA policy version in Data basis when known', () => {
    expect(headings(deadlinesHelp(3))).toEqual(['What it shows', 'Badges', 'Data basis']);
    expect(String(deadlinesHelp(3).sections.at(-1)?.text)).toContain('version 3');
    expect(headings(deadlinesHelp(null))).toEqual(['What it shows', 'Badges']);
  });

  it('production day: the certification rule, worded for a day period or its shifts', () => {
    expect(dayHelp(true).title).toBe('About the production day');
    expect(JSON.stringify(dayHelp(true))).toMatch(/approved period/);
    expect(JSON.stringify(dayHelp(false))).toMatch(/approved shifts/);
  });

  it('value: the provisional sentence that left the card, and one view at a time', () => {
    const help = valueHelp();
    expect(help.title).toBe('About the loss value');
    expect(JSON.stringify(help)).toContain('Provisional: includes a revision that is not approved.');
    expect(headings(help)).toEqual(['What it shows', 'Valuation view', 'Status', 'When figures are missing']);
  });

  it('restatement (UI review 10.4, D10): what it is, the two dates, the treatments, decided once; sentence-case title', () => {
    const help = restatementHelp();
    expect(help.title).toBe('About the restatement');
    expect(headings(help)).toEqual(['What it shows', 'Operational date and posting date', 'Treatment', 'Decided once']);
    expect(JSON.stringify(help)).toMatch(/correction of an error.*change in estimate.*another adjustment.*no posting/);
  });

  it('no model words', () => {
    for (const help of [approvalHelp(), codingHelp(true), codingHelp(false), deadlinesHelp(2), dayHelp(true), valueHelp(), restatementHelp()]) expect(JSON.stringify(help)).not.toMatch(MODEL_WORDS);
  });
});
