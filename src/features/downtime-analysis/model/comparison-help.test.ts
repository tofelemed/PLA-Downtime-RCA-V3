import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { comparisonHelp, NO_RUN_BASIS } from './comparison-help';
import { tilesOf } from './kpi-display';

const textOf = (help: CardHelpContent) =>
  help.sections
    .flatMap((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])])
    .filter((part): part is string => typeof part === 'string')
    .join('\n');

const THIS = 'Include drafts · 42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 12 Nov 02:28';

/** Page 16 rulings 7–9, 14–17: one help for the previous-period comparison, both windows in its data basis. */
describe('previous-period comparison help', () => {
  it('parts in order', () => {
    const help = comparisonHelp({ previousBasis: NO_RUN_BASIS, thisBasis: THIS });
    expect(help.title).toBe('About Previous-period comparison');
    expect(help.eyebrow).toBe('Downtime analysis');
    expect(help.sections.map((section) => section.heading)).toEqual([
      'What it shows', 'How the figures fit together', 'Figures', 'Where the figures lead', 'When figures are missing', 'Data basis',
    ]);
  });

  it('comparison', () => {
    const text = textOf(comparisonHelp({ previousBasis: NO_RUN_BASIS, thisBasis: THIS }));
    for (const tile of tilesOf(['downtime_total', 'stop_count', 'mean_stop_duration', 'scheduled_availability'])) expect(text).toContain(tile.note);
    for (const phrase of ['nothing is subtracted', 'no status', 'Export period summary exports this window', 'Previous window: no calculation run.', `This window: ${THIS}.`]) {
      expect(text).toContain(phrase);
    }
    expect(text).not.toMatch(/HDPE-TRAIN|17 Oct/);
    expect(text).not.toMatch(/\b(server|slice|bucket|payload|engine)\b/i);
  });

  it('a filled earlier window states its own basis; unknown bases are left out', () => {
    const filled = textOf(comparisonHelp({ previousBasis: 'Include drafts · 30 calculation runs', thisBasis: THIS }));
    expect(filled).toContain('Previous window: Include drafts · 30 calculation runs.');
    expect(comparisonHelp({ previousBasis: null, thisBasis: null }).sections.at(-1)?.text).toBe('Export period summary exports this window.');
  });
});
