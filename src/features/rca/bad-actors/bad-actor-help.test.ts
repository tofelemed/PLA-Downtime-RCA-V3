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

describe('page 21: the help of Top bad actors (rulings S14, 21.8–21.11)', () => {
  it('title, eyebrow and parts in order', () => {
    const content = help();
    expect(content.title).toBe('About top bad actors');
    expect(content.eyebrow).toBe('Asset reliability');
    expect(content.sections.map((section) => section.heading)).toEqual([
      'What it shows',
      'How the figures fit together',
      'Figures',
      'Bad-actor trigger',
      'Where the rows lead',
      'Downtime › Causes & Pareto › Assets',
      'When figures are missing',
      'Data basis',
    ]);
  });

  it('says how the figures are built: the declared cause event, incidents, not-shared downtime, the top N without a total', () => {
    const fit = part('How the figures fit together');
    expect(fit).toContain('on a declared plant it is the production loss event the OT system declares');
    expect(fit).toContain('a repeat incident counted once');
    expect(fit).toContain('not shared with overlapping stops');
    expect(fit).toContain('Quantity is ranked in t, the unit with the most approved loss');
    expect(fit).toContain('The list is the top 5, not every asset, so it has no total');
    expect(part('Figures')).toContain('Approved value (USD)');
  });

  it('where the rows lead, and why quantity and value open nothing', () => {
    const leads = part('Where the rows lead');
    expect(leads).toContain('approved loss lines are not listed by asset');
    expect(leads).toContain('every open recommendation, not only this asset’s');
    expect(leads).toContain('lists stops overlapping the window and no work orders');
    expect(part('Downtime › Causes & Pareto › Assets')).toContain('The same asset shows different figures on the two pages');
  });

  it('the trigger part says a firing and today’s figure are two facts', () => {
    const trigger = part('Bad-actor trigger');
    expect(trigger).toContain('so after a firing the figure can read below the limit');
  });

  it('page 32 follow-up: what a firing does and the critical-asset limit follow the RCA trigger settings, not today’s values', () => {
    const trigger = part('Bad-actor trigger');
    expect(trigger).toContain('it recommends an investigation, or opens a Draft one when the RCA trigger settings say so');
    expect(trigger).not.toContain('never opens one');
    const figures = part('Figures');
    expect(figures).toContain('against the policy’s limit (multiplied by the critical-asset factor of the RCA trigger settings for a critical asset)');
    expect(figures).not.toContain('halved');
  });

  it('data basis: the old ⓘ sentence word for word with the view’s source, then the basis sentence', () => {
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
