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

describe('status card help (page 6 ruling 17)', () => {
  const help = statusCardHelp({ periods: 43 }, count);

  it('has the D10 parts in order; the card adds the runs and coverage to its Data basis', () => {
    expect(headings(help.sections)).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Where the figures lead', 'When figures are missing', 'Data basis']);
    const basis = String(sectionOf(help.sections, 'Data basis')?.text);
    expect(basis).toContain('current revision');
    expect(basis).toContain('only whether the Provisional mark shows');
    expect(basis).not.toMatch(/calculation run|%|\d/);
  });

  it('names the four figures in the card order; Unaccounted is the plan-ledger state', () => {
    const terms = sectionOf(help.sections, 'Figures')?.terms ?? [];
    expect(terms.map((term) => term.term)).toEqual(['Workflow', 'Unaccounted', 'Age (not approved)', 'Held up']);
    expect(String(terms[1].text)).toContain('plan-ledger balance');
  });

  it('fits the counts together with the server\'s period count and no other number', () => {
    const lines = (sectionOf(help.sections, 'How the figures fit together')?.lines ?? []).join(' ');
    expect(lines).toContain('the 43 periods');
    expect(lines.match(/\d+/g)).toEqual(['43', '43']);
    expect(statusCardHelp({ periods: 1 }, count).sections[1].lines?.[0]).toContain('the 1 period.');
  });

  it('says why age, held-up and zero counts open nothing', () => {
    const lead = sectionOf(help.sections, 'Where the figures lead')?.terms ?? [];
    expect(lead.map((term) => term.term)).toEqual(['A Workflow or Unaccounted count', 'Age, Held up, zero counts']);
    expect(String(lead[1].text)).toMatch(/no list of their own/i);
    expect(textOf(help.sections)).not.toMatch(/ISO 22400/);
  });
});

describe('overdue card help', () => {
  it('names the SLA hours and its policy version from the response', () => {
    const help = overdueCardHelp(SLA, 38, 38, count);
    expect(headings(help.sections)).toEqual(['What it shows', 'Figures', 'Where the figures lead', 'When figures are missing', 'Data basis']);
    expect(String(sectionOf(help.sections, 'What it shows')?.text)).toMatch(/12 h.*24 h.*waiting for data is not counted/);
    expect(String(sectionOf(help.sections, 'Data basis')?.text)).toContain('Reconciliation SLA policy version 3');
    expect(textOf(help.sections)).not.toContain('oldest are listed');
  });

  it('the limit sentence only when the list is cut, with the server\'s listed count', () => {
    const lead = String(sectionOf(overdueCardHelp(SLA, 120, 50, count).sections, 'Where the figures lead')?.text);
    expect(lead).toContain('Only the 50 oldest are listed');
    expect(lead).toContain('all 120');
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
    expect(sectionOf(help.sections, 'How the figures fit together')?.lines?.[0]).toContain('the same 40 product slices');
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
