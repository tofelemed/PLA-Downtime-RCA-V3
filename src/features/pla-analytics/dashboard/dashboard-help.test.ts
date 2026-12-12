import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { dashboardScope } from '../model/dashboard-scope';
import { dashboardBasis, downtimeHelp, latestEventsHelp, oeeHelp, productionHelp, reconciliationHelp, reliabilityHelp } from './dashboard-help';
import { OPERATIONAL_LABEL, RECONCILED_LABEL } from './oee-tile-model';
import { trendTotal } from './page39-fixtures';

const text = (help: CardHelpContent) =>
  help.sections.map((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])].join(' ')).join(' ');
const labels = { operational: OPERATIONAL_LABEL, reconciled: RECONCILED_LABEL };
const quantity = (value: string | null) => `${Number(value).toFixed(2)} t`;
const total = trendTotal() as Parameters<typeof productionHelp>[0]['total'];

const HELPS: Array<[CardHelpContent, string]> = [
  [productionHelp({ total, quantity, basis: 'Approved revisions only', declared: false }), 'About production vs plan'],
  [oeeHelp({ labels, basis: null, declared: false }), 'About OEE'],
  [downtimeHelp({ basis: null }), 'About downtime'],
  [reliabilityHelp(), 'About asset reliability'],
  [reconciliationHelp(['none', 'draft']), 'About reconciliation'],
  [latestEventsHelp(), 'About latest loss events'],
];

describe('page 39 card helps (ruling 18)', () => {
  it('six helps under the eyebrow "Dashboard" with their titles and no code words', () => {
    for (const [help, title] of HELPS) {
      expect(help.eyebrow).toBe('Dashboard');
      expect(help.title).toBe(title);
      expect(text(help)).not.toMatch(/server|slice|bucket|payload/i);
    }
  });

  it('keeps the toggletip texts word for word', () => {
    expect(text(oeeHelp({ labels, basis: null, declared: false }))).toContain('OEE component of the calculated periods (not the downtime scheduled availability)');
    expect(text(oeeHelp({ labels, basis: null, declared: false }))).toContain('Operational OEE (ISO 22400): good output at the sustained rate (as time) ÷ scheduled time.');
    expect(text(downtimeHelp({ basis: null }))).toContain('Run time ÷ scheduled time, from the stop records of the window (not the OEE availability)');
    expect(text(reliabilityHelp())).toContain('Actions waiting for their effectiveness result');
    expect(text(reconciliationHelp(['draft']))).toContain('Production periods of the window in the workflow state "Draft".');
  });

  it('reconciliation: which periods, in the month close’s one phrase (UI review 39.1)', () => {
    const help = text(reconciliationHelp(['draft']));
    expect(help).toContain('an approved plan or declared target');
    expect(help).toContain('the same periods My work and Month close count');
    expect(help).not.toMatch(/periods an approved plan covers/);
  });

  it('production: the identity with the live figures and the statement words kept apart', () => {
    const help = text(productionHelp({ total, quantity, basis: 'Approved revisions only', declared: false }));
    expect(help).toContain('Explained by causes + Not explained by a cause = Below plan');
    expect(help).toContain('115.00 t + 0.00 t = 115.00 t');
    expect(help).toContain("Not the accounting statement's Production shortfall");
    expect(help).toContain('Approved revisions only');
  });

  it('the declared lines only on a declared plant', () => {
    expect(text(oeeHelp({ labels, basis: null, declared: true }))).toContain('Their OEE is the declared actual good tonnes over the ideal and is labelled “from declared production”; performance and quality stay blank and their losses stay declared.');
    expect(text(oeeHelp({ labels, basis: null, declared: false }))).not.toContain('from declared production');
    expect(text(productionHelp({ total, quantity, basis: null, declared: true }))).toContain('the labels of the reason codes');
    expect(text(productionHelp({ total, quantity, basis: null, declared: false }))).not.toContain('the labels of the reason codes');
  });

  it('data basis: approved only, the window in the plant form, the step and the as-of time', () => {
    const scope = dashboardScope('30d', {}, Date.parse('2026-11-13T09:30:00Z'));
    expect(dashboardBasis(scope, '2026-11-13T09:30:00Z', { timeZone: 'Asia/Tehran' })).toBe('Approved revisions only · 14 Oct 13:00 – 13 Nov 13:00 · by day · as of 13 Nov 13:00');
  });
});
