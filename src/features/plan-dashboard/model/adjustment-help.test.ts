import { describe, expect, it } from 'vitest';
import { ADJUSTMENT_KIND_LABELS } from './actuals-labels';
import { ADJUSTMENT_KIND_HELP, adjustmentFormHelp } from './adjustment-help';

const MODEL_WORDS = /\b(server|slices?|payload|buckets?|engines?)\b/i;

describe('help of the actuals adjustment form (page 11 ruling 5)', () => {
  it('is titled for the card and holds its five sections in order', () => {
    const help = adjustmentFormHelp();
    expect(help.eyebrow).toBe('Production period');
    expect(help.title).toBe('About actuals adjustments');
    expect(help.sections.map((s) => s.heading)).toEqual(['What it does', 'Fields', 'Who decides', 'When it is refused', 'Declared periods']);
  });

  it('explains each Corrects choice from the one term source', () => {
    const fields = adjustmentFormHelp().sections.find((s) => s.heading === 'Fields');
    for (const [kind, label] of Object.entries(ADJUSTMENT_KIND_LABELS)) {
      const term = fields?.terms?.find((t) => t.term === `Corrects: ${label}`);
      expect(term?.text).toBe(ADJUSTMENT_KIND_HELP[kind]);
    }
    expect(ADJUSTMENT_KIND_HELP.rework).toMatch(/never first-pass good/);
  });

  it('says who decides and how a declared period takes its actual', () => {
    const help = adjustmentFormHelp();
    expect(String(help.sections.find((s) => s.heading === 'Who decides')?.text)).toMatch(/^A manager approver who is not you/);
    expect(String(help.sections.find((s) => s.heading === 'Declared periods')?.text)).toMatch(/production loss event/);
  });

  it('no section is empty and no model words', () => {
    for (const section of adjustmentFormHelp().sections) expect(Boolean(section.text) || (section.terms?.length ?? 0) > 0).toBe(true);
    expect(JSON.stringify(adjustmentFormHelp())).not.toMatch(MODEL_WORDS);
  });
});
