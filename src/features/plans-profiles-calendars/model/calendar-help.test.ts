import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { calendarVersionsHelp, crewsHelp, detailsHelp, previewHelp, versionCardHelp } from './calendar-help';

const textOf = (help: CardHelpContent) =>
  help.sections.map((s) => [s.heading, s.text, ...(s.lines ?? []), ...(s.terms ?? []).flatMap((t) => [t.term, t.text])].join(' ')).join(' ');

describe('calendar "?" (owner 14 Dec 2026: rules and formulas only)', () => {
  it('the versions help: which calendar applies, the production day, the scheduled-time formula and the publishing rule', () => {
    const help = calendarVersionsHelp({ showsSites: false });
    expect(help.sections.map((s) => s.heading)).toEqual(['Which calendar applies', 'Production day', 'Scheduled time', 'Publishing']);
    expect(textOf(help)).toContain('keeps only its working windows');
    expect(textOf(help)).toContain('Sustained capacity = sustained rate × scheduled time');
    expect(textOf(help)).not.toContain('What it shows');
  });

  it('no help uses the banned words or explains the screen', () => {
    const all = [calendarVersionsHelp({ showsSites: false }), crewsHelp({ showsSites: false }), versionCardHelp(), detailsHelp(), previewHelp()].map(textOf).join(' ');
    for (const word of ['server', 'template', 'override', 'instance', 'does not shorten', 'what it shows', 'who can change']) expect(all.toLowerCase()).not.toContain(word);
  });
});
