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
const termsOf = (input: PortfolioHelpInput) => portfolioHelp(input).sections.flatMap((section) => (section.terms ?? []).map((term) => term.term));

describe('page 23: the help of the cause portfolio (ruling 23.14)', () => {
  it('title, eyebrow and parts in order', () => {
    const help = portfolioHelp(INPUT);
    expect(help.title).toBe('About loss, cause, action and outcome');
    expect(help.eyebrow).toBe('Asset reliability');
    expect(help.sections.map((section) => section.heading)).toEqual([
      'What it shows',
      'How the figures fit together',
      'Figures',
      'Where the rows lead',
      'Recurring causes',
      'When figures are missing',
      'Data basis',
    ]);
  });

  it('the note first in How the figures fit together, unchanged; the kind names the no-code row', () => {
    const fit = portfolioHelp(INPUT).sections[1];
    expect(wordsOf(fit.lines?.[0])).toBe(NOTE);
    const fitWords = wordsOf(fit);
    expect(fitWords).toContain('what the baseline expected against what was observed, summed over each investigation’s latest evaluated action');
    expect(fitWords).toContain('scaled to the verification window by run hours, the same run hours as the effectiveness verdict');
    expect(fitWords).toContain('when nothing ran in the window, nothing was expected');
    expect(fitWords).toContain('Calendar days are used instead when the baseline has no run hours or the window’s run time is not known (no state data)');
    expect(fitWords).toContain('When state data covers only part of the window, the figure is less certain; the verdict says so.');
    expect(fitWords).not.toContain('by its days');
    expect(fitWords).toContain('“fewer” or “less” means better than the baseline, “more” means worse');
    expect(fitWords).toContain('It is a difference, not a rate per investigation');
    expect(fitWords).toContain('a short verification window gives small fractions (“0.01 fewer recurrences than expected”)');
    expect(fitWords).not.toContain('a minus means more');
    expect(fitWords).not.toContain('Positive =');
    expect(wordsOf(portfolioHelp(INPUT).sections[2])).toContain('Zero counts are left out; “None” when every count is zero');
    expect(wordsOf(portfolioHelp({ ...INPUT, kind: 'direct' }).sections[0])).toContain('No direct-cause code');
  });

  it('where the rows lead: what the links carry and why action and verdict counts have none', () => {
    const leads = wordsOf(portfolioHelp(INPUT).sections[3]);
    expect(leads).toContain('carries neither the window, the unit nor the cause kind');
    expect(leads).toContain('actions are not listed by cause code');
  });

  it('data basis: the window opened, the value basis and the basis sentence', () => {
    const basis = wordsOf(portfolioHelp(INPUT).sections[6]);
    expect(basis).toContain('Investigations opened 15 Aug – 13 Nov 2026');
    expect(basis).toContain('Value basis: Contribution margin.');
    expect(basis).toContain('Approved plan lines of the latest approved revision of each period.');
  });

  it('without money: no money terms and no value basis', () => {
    const input = { ...INPUT, withMoney: false };
    expect(termsOf(input).some((term) => /Approved loss|Claimed avoided/.test(term))).toBe(false);
    const basis = wordsOf(portfolioHelp(input).sections[6]);
    expect(basis).toContain('Investigations opened 15 Aug – 13 Nov 2026');
    expect(basis).not.toContain('Value basis');
  });

  it('no internal words', () => {
    const all = portfolioHelp(INPUT).sections.map(wordsOf).join(' ').toLowerCase();
    for (const word of ['server', 'slice', 'engine', 'bucket', 'payload']) expect(all).not.toContain(word);
  });
});
