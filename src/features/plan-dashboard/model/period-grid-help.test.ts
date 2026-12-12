import { isValidElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { periodGridHelp, slaPolicyVersionOf } from './period-grid-help';

const WINDOW = '17 Oct 2026 06:00 – 18 Oct 2026 06:00';
const COMPUTED = { isDay: false, isDeclared: false };
const DECLARED_DAY = { isDay: true, isDeclared: true };

const textOf = (node: ReactNode): string => {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  return isValidElement<{ children?: ReactNode }>(node) ? textOf(node.props.children) : '';
};

const allText = (help: CardHelpContent) =>
  help.sections
    .flatMap((section) => [section.heading, textOf(section.text), ...(section.lines ?? []).map(textOf), ...(section.terms ?? []).flatMap((term) => [term.term, textOf(term.text)])])
    .join('\n');

const section = (help: CardHelpContent, heading: string) => help.sections.find((entry) => entry.heading === heading);

/** Page 9 rulings 10, 16–18: the one help dialog of "Production periods" (owner D10). */
describe('period grid help', () => {
  it('has its parts in reading order', () => {
    const help = periodGridHelp({ regime: COMPUTED, window: WINDOW, slaVersion: null, timezone: 'Asia/Tehran' });
    expect(help.sections.map((entry) => entry.heading)).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Filters', 'Where the rows lead', 'When figures are missing', 'Data basis']);
    expect(section(help, 'Figures')?.terms?.map((term) => term.term)).toEqual(['Period', 'Target', 'Actual', 'Gap', 'Attributed', 'Unaccounted', 'Data quality', 'Inputs', 'Workflow', 'Due', 'Calculated']);
    expect(section(help, 'Filters')?.terms?.map((term) => term.term)).toEqual(['Workflow state', 'Unaccounted', 'Figures of', 'Go to date']);
  });

  it('"What it shows" carries the rows, the listed rows\' regime and the revision, without formulas or the window (UI review 9.11)', () => {
    const computed = textOf(section(periodGridHelp({ regime: COMPUTED, window: WINDOW, slaVersion: null, timezone: 'Asia/Tehran' }), 'What it shows')?.text);
    expect(computed).toContain('Plan ledger.');
    expect(computed).toContain('revision chosen in the band');
    expect(computed).not.toContain(WINDOW);
    expect(computed).not.toMatch(/=/);
    expect(computed).not.toContain('one plant day');
    const declared = textOf(section(periodGridHelp({ regime: DECLARED_DAY, window: WINDOW, slaVersion: null, timezone: 'Asia/Tehran' }), 'What it shows')?.text);
    expect(declared).toContain('OT declares');
    expect(declared).toContain('Each row is one plant day.');
  });

  it('says how the figures fit together and how Attributed maps to the statement (bridges)', () => {
    const help = periodGridHelp({ regime: COMPUTED, window: WINDOW, slaVersion: null, timezone: 'Asia/Tehran' });
    expect(section(help, 'How the figures fit together')?.lines?.map(textOf)).toEqual(['Gap = Target − Actual (negative when the period produced above plan)', 'Gap = Attributed + Tolerance adjustment + Unaccounted']);
    const text = allText(help);
    expect(text).toContain('bridge');
    expect(text).toContain('Net accounted loss');
    expect(text).toContain('lowest share');
    expect(text).toContain('Unaccounted, Over-accounted and Conflict');
    expect(text).toContain('Above tolerance');
    expect(text).not.toMatch(/ISO 22400/);
  });

  it('says each formula once, the window once, and no model words (UI review 9.11)', () => {
    for (const regime of [COMPUTED, DECLARED_DAY]) {
      const help = periodGridHelp({ regime, window: WINDOW, slaVersion: 2, timezone: 'Asia/Tehran' });
      const text = allText(help);
      expect(text.split('Gap = Attributed').length - 1).toBe(1);
      expect(text.split('Gap = Target').length - 1).toBe(1);
      expect(text.split(WINDOW).length - 1).toBe(1);
      expect(textOf(section(help, 'Data basis')?.text)).toContain(WINDOW);
      expect(text).not.toMatch(/server|slice/i);
      expect(help.title).toBe('About production periods');
    }
  });

  it('names the plan basis and header target in the data basis, after the window, when known (page 9 ruling 20)', () => {
    const basis = 'Quantity-based · header target 224 (profile unit)';
    const help = periodGridHelp({ regime: COMPUTED, window: WINDOW, planBasis: basis, slaVersion: null, timezone: 'Asia/Tehran' });
    expect(textOf(section(help, 'Data basis')?.text)).toContain(`plan window ${WINDOW} · ${basis} · revision`);
    expect(allText(help).split(basis).length - 1).toBe(1);
    expect(textOf(section(periodGridHelp({ regime: COMPUTED, window: WINDOW, slaVersion: null, timezone: 'Asia/Tehran' }), 'Data basis')?.text)).toContain(`plan window ${WINDOW} · revision`);
  });

  it('gives the declared meaning of Attributed and Unaccounted only for declared rows', () => {
    const term = (regime: typeof COMPUTED, name: string) => textOf(section(periodGridHelp({ regime, window: WINDOW, slaVersion: null, timezone: 'Asia/Tehran' }), 'Figures')?.terms?.find((entry) => entry.term === name)?.text);
    expect(term(DECLARED_DAY, 'Attributed')).toContain('reasons coded on the production loss event');
    expect(term(DECLARED_DAY, 'Unaccounted')).toContain('the part of the shortfall without a reason');
    expect(term(COMPUTED, 'Attributed')).not.toContain('production loss event');
  });

  it('names the SLA policy version of the rows, and none when no row has an SLA', () => {
    const due = (version: number | null) => textOf(section(periodGridHelp({ regime: COMPUTED, window: WINDOW, slaVersion: version, timezone: 'Asia/Tehran' }), 'Figures')?.terms?.find((term) => term.term === 'Due')?.text);
    expect(due(3)).toContain('SLA policy version 3');
    expect(due(null)).not.toMatch(/version/);
    const rows = [{ sla: null }, { sla: { policyVersion: 3 } }] as unknown as PeriodSummaryView[];
    expect(slaPolicyVersionOf(rows)).toBe(3);
    expect(slaPolicyVersionOf([{ sla: null }] as unknown as PeriodSummaryView[])).toBeNull();
  });

  it('holds no number the server did not send: the only digits are the window and the policy version', () => {
    const text = allText(periodGridHelp({ regime: DECLARED_DAY, window: 'WINDOW', slaVersion: 7, timezone: 'Asia/Tehran' }));
    expect(text.replace('version 7', '')).not.toMatch(/\d/);
    expect(text).toContain('Asia/Tehran');
  });
});
