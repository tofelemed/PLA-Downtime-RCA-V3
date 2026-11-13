import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { ACTIVE_REPAIR_INFO, attributedHelp, eventHelp, periodsHelp, verificationHelp, viewHelp } from './event-detail-help';

const headings = (content: CardHelpContent) => content.sections.map((section) => section.heading);
const text = (content: CardHelpContent) => content.sections.map((section) => String(section.text ?? '')).join(' ');

describe('event page helps (page 30 rulings 8, 10, 16, 20, 23, 25)', () => {
  it('part headings per help, under the eyebrow "Event"', () => {
    expect(headings(eventHelp())).toEqual(['What it shows', 'Kind and family', 'Classification', 'Source', 'Who can change it']);
    expect(headings(verificationHelp())).toEqual(['What it shows', 'Who may', 'When it clears', 'What it does not do']);
    expect(headings(attributedHelp({ declared: false }))).toEqual(['What it shows', 'Approved and provisional', 'Value']);
    expect(headings(periodsHelp())).toEqual(['What it shows', 'Before you edit', 'No plan']);
    for (const content of [eventHelp(), verificationHelp(), periodsHelp(), viewHelp('history')]) expect(content.eyebrow).toBe('Event');
    expect(viewHelp('conflicts').title).toBe('About source conflicts');
  });

  it('the Repair help keeps the active-repair sentence word for word', () => {
    expect(text(viewHelp('repair'))).toContain(ACTIVE_REPAIR_INFO);
    expect(text(viewHelp('repair'))).toContain('Mean active repair time (MTTR)');
  });

  it('the attributed help adds the declared sentence on a declared plant; Values names manual events', () => {
    expect(text(attributedHelp({ declared: true }))).toContain('Stops create no loss lines');
    expect(text(viewHelp('details', { manual: true }))).toContain('Entered manually: no source values.');
  });

  it('no internal words', () => {
    const all = [eventHelp(), verificationHelp(), attributedHelp({ declared: true }), periodsHelp(), ...(['details', 'conflicts', 'evidence', 'history', 'repair', 'related'] as const).map((view) => viewHelp(view))].map(text).join(' ');
    expect(all).not.toMatch(/\b(server|payload|slice|bucket|upsert)\b/i);
  });
});
