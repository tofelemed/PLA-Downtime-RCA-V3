import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { createElement, Fragment, type ReactNode } from 'react';
import type { HelpSection } from '@/features/ux-kit/card-help';
import { portfolioHelp, type PortfolioHelpInput } from './portfolio-help';

/** The words of a help part as a reader sees them (texts, lines and terms). */
function wordsOf(section: HelpSection | ReactNode): string {
  const nodes: ReactNode[] =
    section && typeof section === 'object' && 'heading' in section
      ? [section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, ' ', term.text, ' '])]
      : [section as ReactNode];
  const { container, unmount } = render(createElement(Fragment, null, ...nodes));
  const text = container.textContent ?? '';
  unmount();
  return text;
}

const NOTE = 'Approved loss (ledger, approved revisions only), claimed avoided loss (action owners) and realised difference are separate figures; they are never added together.';
const INPUT: PortfolioHelpInput = { note: NOTE, view: 'contribution_margin', basis: 'approved plan lines of the latest approved revision of each period', windowText: '15 Aug – 13 Nov 2026', kind: 'root', withMoney: true };

describe('page 23: the one "?" of the cause portfolio (owner 14 Dec 2026: ranking rule, formulas, data basis only)', () => {
  it('title, eyebrow and parts in order', () => {
    const help = portfolioHelp(INPUT);
    expect(help.title).toBe('About the cause portfolio');
    expect(help.eyebrow).toBe('Reliability');
    expect(help.sections.map((section) => section.heading)).toEqual(['How rows are built', 'Formulas', 'Data basis']);
  });

  it('how rows are built: the grouping by the chosen kind, the order, the no-code row and no total (owner 16 Dec 2026: a few lines)', () => {
    const rows = wordsOf(portfolioHelp(INPUT).sections[0]);
    expect(rows).toContain('by the cause code of their root causes, most investigations first');
    expect(rows).toContain('“No root-cause code”');
    expect(rows).toContain('rows are never added');
    expect(wordsOf(portfolioHelp({ ...INPUT, kind: 'direct' }).sections[0])).toContain('No direct-cause code');
  });

  it('the note first in Formulas, unchanged; the realised difference with the D14 rule; the counts', () => {
    const fit = portfolioHelp(INPUT).sections[1];
    expect(wordsOf(fit.lines?.[0])).toBe(NOTE);
    const fitWords = wordsOf(fit);
    expect(fitWords).toContain('Realized difference = observed − expected (the baseline scaled to the verification window by run hours)');
    expect(fitWords).toContain('summed over each investigation’s latest evaluated action');
    expect(fitWords).toContain('actions reading “Not enough evidence yet” are left out (“Not verifiable yet” when none is left)');
    expect(fitWords).toContain('Not verified yet = an action not cancelled and without a verdict');
    expect(fitWords).toContain('Claims in another currency are counted, never converted.');
  });

  it('data basis: the window opened, the value basis and the basis sentence', () => {
    const basis = wordsOf(portfolioHelp(INPUT).sections[2]);
    expect(basis).toContain('Investigations opened 15 Aug – 13 Nov 2026');
    expect(basis).toContain('Value basis: Contribution margin.');
    expect(basis).toContain('Approved plan lines of the latest approved revision of each period.');
  });

  it('without money: no claims rule and no value basis', () => {
    const input = { ...INPUT, withMoney: false };
    expect(wordsOf(portfolioHelp(input).sections[1])).not.toContain('Claims in another currency');
    const basis = wordsOf(portfolioHelp(input).sections[2]);
    expect(basis).toContain('Investigations opened 15 Aug – 13 Nov 2026');
    expect(basis).not.toContain('Value basis');
  });

  it('no internal words and no glossary of terms', () => {
    const help = portfolioHelp(INPUT);
    expect(help.sections.every((section) => !section.terms)).toBe(true);
    const all = help.sections.map(wordsOf).join(' ').toLowerCase();
    for (const word of ['server', 'slice', 'engine', 'bucket', 'payload']) expect(all).not.toContain(word);
  });
});
