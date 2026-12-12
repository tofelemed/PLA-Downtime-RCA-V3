import { describe, expect, it } from 'vitest';
import type { HelpSection } from '@/features/ux-kit/card-help';
import { parseScope } from './analytics-scope';
import { overdueCardHelp, periodListHelp, qualityCardHelp, statusCardHelp } from './reconciliation-help';

const count = (value: number) => String(value);
const SLA = { version: 3, submitWithinHours: 12, approveWithinHours: 24, escalations: [], rejectionEscalationCount: 3 };
const headings = (sections: readonly HelpSection[]) => sections.map((section) => section.heading);
const sectionOf = (sections: readonly HelpSection[], heading: string) => sections.find((section) => section.heading === heading);
/** Every word of a help as one string (texts, lines and terms), to read what it says. */
const textOf = (sections: readonly HelpSection[]) =>
  sections.map((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])].join(' ')).join(' ');

describe('status card help (page 6 ruling 17; owner P01 D4)', () => {
  const help = statusCardHelp({ periods: 43 }, count);

  it('is the formula and one rule only', () => {
    expect(headings(help.sections)).toEqual(['Formula', 'Rule']);
    expect(String(sectionOf(help.sections, 'Rule')?.text)).toContain('current revision');
    expect(help.eyebrow).toBeUndefined();
  });

  it('fits the counts together with the server\'s period count and no other number', () => {
    const lines = (sectionOf(help.sections, 'Formula')?.lines ?? []).join(' ');
    expect(lines).toContain('the 43 periods');
    expect(lines.match(/\d+/g)).toEqual(['43', '43']);
    expect(statusCardHelp({ periods: 1 }, count).sections[0].lines?.[0]).toContain('the 1 period.');
    expect(textOf(help.sections)).not.toMatch(/ISO 22400|What it shows|Data basis/);
  });
});

describe('overdue card help (owner P01 D4)', () => {
  it('is the SLA formula with the response\'s hours and the one rule', () => {
    const help = overdueCardHelp(SLA, count);
    expect(headings(help.sections)).toEqual(['Formula', 'Rule']);
    expect(String(sectionOf(help.sections, 'Formula')?.lines?.[0])).toMatch(/not submitted within 12 h, or not approved within 24 h/);
    expect(String(sectionOf(help.sections, 'Rule')?.text)).toBe('Time waiting for data is not counted.');
    expect(textOf(help.sections)).not.toMatch(/oldest are listed|policy version/);
  });
});

describe('actuals quality card help', () => {
  it('gives the server rule of each quality state and keeps coverage apart from the note\'s share', () => {
    const help = qualityCardHelp(false, 40, count);
    expect(headings(help.sections)).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Where the figures lead', 'When figures are missing', 'Data basis']);
    const terms = sectionOf(help.sections, 'Figures')?.terms ?? [];
    const states = String(terms.find((term) => term.term === 'Quality state')?.text);
    for (const rule of ['Complete: a quantity with full coverage', 'Partial:', 'Missing: no quantity and no source', 'Conflict: sources disagree']) expect(states).toContain(rule);
    expect(String(terms.find((term) => term.term === 'Coverage')?.text)).toContain('not the share of periods calculated');
    expect(String(sectionOf(qualityCardHelp(true, 40, count).sections, 'Figures')?.terms?.find((term) => term.term === 'Coverage')?.text)).toContain('not the share of periods approved');
    expect(sectionOf(help.sections, 'How the figures fit together')?.lines?.[0]).toContain('the same 40 product parts');
  });

  it('says where a declared plant takes its actual from, and the revision basis', () => {
    const help = qualityCardHelp(true, 40, count);
    expect(String(sectionOf(help.sections, 'When figures are missing')?.text)).toContain('takes each period’s actual from its production loss event');
    expect(String(sectionOf(help.sections, 'Data basis')?.text)).toContain('Approved revisions only');
  });
});

describe('period list help', () => {
  const scope = parseScope(new URLSearchParams('from=2026-10-11T00:00:00.000Z&to=2026-11-10T00:00:00.000Z&window=Last 30 days'), 0);

  it('says what the list holds and where its rows lead', () => {
    const help = periodListHelp(scope, { kind: 'workflow', state: 'draft' });
    expect(headings(help.sections)).toEqual(['What it shows', 'Where the rows lead', 'Data basis']);
    expect(String(help.sections[0].text)).toContain('last 30 days whose current revision is Draft');
    expect(textOf(help.sections)).not.toContain('lot dispositions');
    expect(String(help.sections[2].text)).toContain('the whole plant');
  });

  it('the quality list adds the lot-disposition sentence and opens Actuals & quality', () => {
    const help = periodListHelp({ ...scope, unitIds: ['u1'] }, { kind: 'quality', state: 'quality' });
    expect(String(help.sections[0].text)).toContain('Quality losses are recorded as lot dispositions');
    expect(String(help.sections[1].text)).toContain('Actuals & quality section');
    expect(String(help.sections[2].text)).toContain('the selected units');
  });
});
