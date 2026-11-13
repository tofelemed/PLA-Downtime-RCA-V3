import { describe, expect, it } from 'vitest';
import { DISPOSITION_CLASS_LABELS, LOT_DISPOSITION_CLASSES } from '@/features/ux-kit/disposition-labels';
import { dispositionHelp, REMEASURED_LABEL } from './disposition-help';

const MODEL_WORDS = /\b(server|slices?|payload|buckets?|engines?|dto)\b/i;
const sectionText = (correction: boolean, heading: string) => String(dispositionHelp({ correction }).sections.find((s) => s.heading === heading)?.text);

describe('help of the product disposition form (page 12 ruling 5)', () => {
  it('is titled for the card and holds its five sections in order', () => {
    const help = dispositionHelp({ correction: false });
    expect(help.eyebrow).toBe('Production period');
    expect(help.title).toBe('About product dispositions');
    expect(help.sections.map((s) => s.heading)).toEqual(['What it does', 'Fields', 'Who decides', 'When it is refused', 'Declared periods']);
  });

  it('explains every class under its own label, the recovery and the reprocessing box', () => {
    const terms = dispositionHelp({ correction: false }).sections.find((s) => s.heading === 'Fields')?.terms?.map((t) => t.term) ?? [];
    for (const value of LOT_DISPOSITION_CLASSES) expect(terms).toContain(DISPOSITION_CLASS_LABELS[value]);
    expect(terms).toContain('Recovered from rework');
    expect(terms).toContain(REMEASURED_LABEL);
    expect(JSON.stringify(dispositionHelp({ correction: false }))).toMatch(/Accepted rework is not good output/);
  });

  it('a correction adds that the approved disposition stays in force; a new record does not', () => {
    expect(sectionText(false, 'Who decides')).toMatch(/^A Quality \/ Lab approver who is not you/);
    expect(sectionText(false, 'Who decides')).not.toMatch(/stays in force/);
    expect(sectionText(true, 'Who decides')).toMatch(/stays in force until the correction is approved/);
    expect(sectionText(true, 'Declared periods')).toMatch(/production loss event/);
  });

  it('no section is empty, repeats the period or the unit, or uses model words', () => {
    for (const correction of [false, true]) {
      const help = dispositionHelp({ correction });
      for (const section of help.sections) expect(Boolean(section.text) || (section.terms?.length ?? 0) > 0).toBe(true);
      expect(JSON.stringify(help)).not.toMatch(MODEL_WORDS);
      expect(JSON.stringify(help)).not.toMatch(/\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)|Extruder/);
    }
  });
});
