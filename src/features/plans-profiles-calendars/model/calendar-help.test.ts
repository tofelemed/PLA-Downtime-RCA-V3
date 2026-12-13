import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { calendarVersionsHelp, crewsHelp, detailsHelp, previewHelp, publishHelp, versionCardHelp } from './calendar-help';

const textOf = (help: CardHelpContent) =>
  help.sections.map((s) => [s.heading, s.text, ...(s.lines ?? []), ...(s.terms ?? []).flatMap((t) => [t.term, t.text])].join(' ')).join(' ');

describe('calendar card helps (page 52 rulings 7, 10, 16, 18, 20, 21)', () => {
  it('the versions help: parts in order, the rule of in force when known, the corrected reduced-hours sentence', () => {
    const help = calendarVersionsHelp({ inForceKnown: true, showsSites: false });
    expect(help.title).toBe('About calendar versions');
    expect(help.eyebrow).toBe('Calendars & crews');
    expect(help.sections.map((s) => s.heading)).toEqual(['What it shows', 'How a unit’s calendar is chosen', 'States', 'Production day', 'Holidays and exclusions', 'What it feeds', 'Who can change it']);
    expect(textOf(help)).toContain('keeps only the working windows entered');
    expect(textOf(help)).toContain('In force');
    expect(textOf(calendarVersionsHelp({ inForceKnown: false, showsSites: false }))).not.toContain('In force');
  });

  it('no help uses the banned words', () => {
    const all = [calendarVersionsHelp({ inForceKnown: true, showsSites: false }), crewsHelp({ showsSites: false }), versionCardHelp(), detailsHelp(), previewHelp(), publishHelp()].map(textOf).join(' ');
    for (const word of ['server', 'template', 'override', 'instance', 'does not shorten']) expect(all.toLowerCase()).not.toContain(word);
  });
});
