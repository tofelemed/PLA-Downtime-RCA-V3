import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { createElement, Fragment, type ReactNode } from 'react';
import type { BadActorReportView } from '@/api/v2/types/bad-actors';
import type { HelpSection } from '@/features/ux-kit/card-help';
import { badActorHelp } from './bad-actor-help';

const REPORT: BadActorReportView = {
  month: '2027-03', calendar: 'gregorian', from: '2026-12-31T20:30:00.000Z', to: '2027-03-31T20:30:00.000Z', windowDays: 90, groupBy: 'asset', rankBy: 'quantity', limit: 5,
  view: 'contribution_margin', viewSource: 'approved_snapshot', currency: 'USD', uom: 't', valuationStatus: 'approved', approvedPeriods: 3, periods: 3, uncoveredPeriods: 0,
  basis: 'Lost quantity and value: approved plan loss lines of approved periods starting in the window, attributed to the asset (and failure mode) of their cause stop',
  items: [],
};

/** The words of a help part as a reader sees them (texts, lines and terms). */
function wordsOf(section: HelpSection): string {
  const nodes: ReactNode[] = [section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, ' ', term.text, ' '])];
  const { container, unmount } = render(createElement(Fragment, null, ...nodes));
  const text = container.textContent ?? '';
  unmount();
  return text;
}

const help = (report: BadActorReportView = REPORT) => badActorHelp({ report, windowText: '1 Jan – 31 Mar 2027' });
const part = (heading: string, report?: BadActorReportView) => {
  const section = help(report).sections.find((entry) => entry.heading === heading);
  if (!section) throw new Error(`no part "${heading}"`);
  return wordsOf(section);
};

describe('page 21: the "?" of Bad actors, trimmed to the ranking rule (owner 14 Dec 2026)', () => {
  it('title, eyebrow and parts in order: the ranking, the trigger rule, the data basis', () => {
    const content = help();
    expect(content.title).toBe('About bad actors');
    expect(content.eyebrow).toBe('Reliability');
    expect(content.sections.map((section) => section.heading)).toEqual(['How assets are ranked', 'Bad-actor trigger', 'Data basis']);
  });

  it('the ranking rule: the measures, approved periods only, incidents counted once, the top N without a total, why the drill can differ', () => {
    const rank = part('How assets are ranked');
    expect(rank).toContain('the top 5 only, so no total');
    expect(rank).toContain('Approved lost quantity (t, the unit with the most approved loss)');
    expect(rank).toContain('Periods not approved, or that no approved plan or declared target covers, add nothing');
    expect(rank).toContain('a repeat incident once');
    expect(rank).toContain('overlapping the window (no work orders), so their count can differ from Incidents');
  });

  it('the trigger rule: the critical-asset factor, and a firing and today’s figure are two facts', () => {
    const trigger = part('Bad-actor trigger');
    expect(trigger).toContain('multiplied by the critical-asset factor for a critical asset');
    expect(trigger).toContain('so after a firing it can read below the limit');
    expect(trigger).not.toContain('halved');
  });

  it('data basis: the window with the view’s source, then the basis sentence', () => {
    const basis = part('Data basis');
    expect(basis).toContain('Rolling 90 days: 1 Jan – 31 Mar 2027 (both included). Value basis: Contribution margin (the view frozen when the periods were approved).');
    expect(basis).toContain('Lost quantity and value: approved plan loss lines of approved periods starting in the window, attributed to the asset (and failure mode) of their cause stop.');
    expect(part('Data basis', { ...REPORT, viewSource: 'policy_default' })).toContain('Value basis: Contribution margin (the policy default).');
    expect(part('Data basis', { ...REPORT, viewSource: undefined })).toContain('Value basis: Contribution margin.');
  });

  it('no internal words', () => {
    const all = help().sections.map(wordsOf).join(' ').toLowerCase();
    for (const word of ['server', 'slice', 'engine', 'bucket', 'payload']) expect(all).not.toContain(word);
  });
});
