import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { createElement, Fragment, type ReactNode } from 'react';
import type { HelpSection } from '@/features/ux-kit/card-help';
import { causeReportHelp } from './cause-report-help';

/** The words of a help part as a reader sees them (texts, lines and terms). */
function wordsOf(section: HelpSection): string {
  const nodes: ReactNode[] = [section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, ' ', term.text, ' '])];
  const { container, unmount } = render(createElement(Fragment, null, ...nodes));
  const text = container.textContent ?? '';
  unmount();
  return text;
}

const MONEY = { view: 'contribution_margin', basis: 'approved plan lines of the latest approved revision of each period', withMoney: true } as const;

describe('page 22: the help of Top recurring causes (rulings 22.5–22.8, 22.10, 22.12)', () => {
  it('title, eyebrow and the two parts: the ranking rule and the data basis (owner 14 Dec 2026, "?" trimmed)', () => {
    const help = causeReportHelp(MONEY);
    expect(help.title).toBe('About recurring causes');
    expect(help.eyebrow).toBe('Reliability');
    expect(help.sections.map((section) => section.heading)).toEqual(['How causes are ranked', 'Data basis']);
  });

  it('the old ⓘ sentence word for word first; the scope, the counting, the approved-loss ranking (owner 16 Dec 2026: a few lines)', () => {
    const [ranking] = causeReportHelp(MONEY).sections.map(wordsOf);
    expect(ranking.startsWith('Investigations of your units naming each code of the cause library; the top 20 by number of investigations.')).toBe(true);
    expect(ranking).toContain('Every investigation to date, whatever its status');
    expect(ranking).toContain('rows are never added');
    expect(ranking).toContain('orders the 20 codes named most by their approved loss');
    expect(ranking).toContain('are not ranked');
    expect(ranking).not.toContain('carries neither the unit nor the cause kind');
  });

  it('data basis with money: the value basis and the basis sentence as sent', () => {
    const basis = wordsOf(causeReportHelp(MONEY).sections.at(-1) as HelpSection);
    expect(basis).toContain('Value basis: Contribution margin.');
    expect(basis).toContain('Approved plan lines of the latest approved revision of each period.');
  });

  it('without money: no approved-loss terms or ranking line, no value basis', () => {
    const help = causeReportHelp({ view: 'contribution_margin', basis: 'approved plan lines', withMoney: false });
    const all = help.sections.map(wordsOf).join(' ');
    expect(all).not.toContain('Approved loss');
    expect(all).not.toContain('Value basis');
    expect(all).not.toContain('approved plan lines');
    expect(help.sections.at(-1)?.heading).toBe('Data basis');
  });

  it('no internal words', () => {
    const all = causeReportHelp(MONEY).sections.map(wordsOf).join(' ').toLowerCase();
    for (const word of ['server', 'slice', 'engine', 'bucket', 'payload']) expect(all).not.toContain(word);
  });
});
