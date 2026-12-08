import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { CALENDAR_TILES, CONTROLLABLE_TILE, SUMMARY_TILES } from './kpi-display';
import { summaryHelp } from './summary-help';

const FIGURES = {
  downtime_total: '7 d 16 h',
  downtime_planned: '28 h 50 min',
  downtime_unplanned: '3 d 17 h',
  downtime_external: '14 h 59 min',
  unknown_time: '2 d 4 h',
  microstop_time: '0 s',
};
const BASIS = '42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 12 Nov 02:28';

/** Every word of the dialog, part by part. */
const textOf = (help: CardHelpContent) =>
  help.sections.map((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])].join('\n')).join('\n');

/** Page 13 ruling 10: the Downtime summary's one help dialog (owner D10). */
describe('summaryHelp', () => {
  const help = summaryHelp({ figures: FIGURES, basis: BASIS });
  const text = textOf(help);

  it('summary parts in order', () => {
    expect(help.eyebrow).toBe('Downtime analysis');
    expect(help.sections.map((section) => section.heading)).toEqual([
      'What it shows', 'How the figures fit together', 'Figures', 'Where the figures lead', 'Micro-stops', 'When figures are missing', 'Calendar basis', 'Data basis',
    ]);
    expect(help.sections.at(-1)?.text).toContain(BASIS);
  });

  it('definitions word for word', () => {
    for (const tile of [...SUMMARY_TILES, CONTROLLABLE_TILE, ...CALENDAR_TILES]) expect(text).toContain(tile.note);
    expect(text).toContain('pilot targets: 95 % by shift end, 99 % at daily approval');
    expect(help.sections[2].terms?.find((term) => term.term === 'Not classified')).toBeDefined();
  });

  it('identity in words, with the shown figures', () => {
    expect(text).toContain('Total downtime = Planned + Unplanned + External + Not classified + Micro-stops');
    expect(text).toContain('Now: 7 d 16 h = 28 h 50 min + 3 d 17 h + 14 h 59 min + 2 d 4 h + 0 s (each rounded as shown)');
    expect(text).toContain('never added to stop time');
    // a "—" figure leaves the line with the shown values out
    expect(textOf(summaryHelp({ figures: { ...FIGURES, microstop_time: null }, basis: BASIS }))).not.toContain('Now:');
  });

  it('micro-stop source, no value', () => {
    expect(text).toContain('per unit and asset class');
    expect(text).toContain('process trips');
    expect(text).not.toContain('60 s');
  });

  it('no-link reasons', () => {
    expect(text).toContain('no list filter holds only these stops yet');
    expect(text).toContain('no list of failures yet');
  });

  it('calendar basis: recorded stops only, so starvation by an upstream stop is not in it (review part 2 M4)', () => {
    expect(text).toContain('recorded stops only (no flow propagation, so time starved by an upstream stop is not counted');
  });

  it('no engineering words; the data basis is left out when unknown', () => {
    expect(text).not.toMatch(/server|bucket|slice|payload|engine/i);
    expect(summaryHelp({ figures: FIGURES, basis: null }).sections.map((section) => section.heading)).not.toContain('Data basis');
  });
});
