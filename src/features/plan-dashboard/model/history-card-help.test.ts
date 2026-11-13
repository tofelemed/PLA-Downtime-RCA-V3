import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { changeProposalsHelp, exportHelp, revisionHistoryHelp } from './history-card-help';

const headings = (content: CardHelpContent) => content.sections.map((s) => s.heading);
const MODEL_WORDS = /\b(server|slices?|payload|job|engines?)\b/i;

describe('card help of History & exports (owner D10, recapture fix)', () => {
  it('revision history: the actions, who acted and the self-decision mark', () => {
    const help = revisionHistoryHelp();
    expect(help.eyebrow).toBe('Production period');
    expect(help.title).toBe('About the revision history');
    expect(headings(help)).toEqual(['What it shows', 'Actions', 'By']);
    expect(JSON.stringify(help)).toMatch(/Stale: inputs changed after submission/);
  });

  it('change proposals: what they are, who decides, and the two ways to correct an approved period', () => {
    const help = changeProposalsHelp();
    expect(help.title).toBe('About change proposals');
    expect(headings(help)).toEqual(['What it shows', 'Decisions', 'Correcting an approved period', 'States']);
    expect(JSON.stringify(help)).toContain('Reopen for revision…');
    expect(JSON.stringify(help)).toMatch(/approved figures stay in force/);
  });

  it('export: approved figures only, the two formats and the checksum', () => {
    const help = exportHelp();
    expect(help.title).toBe('About the export');
    expect(headings(help)).toEqual(['What it shows', 'Approved figures only', 'The file']);
    expect(JSON.stringify(help)).toContain('SHA-256');
  });

  it('no section is empty and no model word reaches the reader', () => {
    for (const help of [revisionHistoryHelp(), changeProposalsHelp(), exportHelp()]) {
      for (const section of help.sections) expect(String(section.text).length).toBeGreaterThan(20);
      expect(JSON.stringify(help)).not.toMatch(MODEL_WORDS);
    }
  });
});
