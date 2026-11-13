import { describe, expect, it } from 'vitest';
import { eventCaseProblem, eventCaseTitle, type EventCaseFacts } from './event-case-prefill';

const STOP: EventCaseFacts = {
  kind: 'Stop',
  unitName: 'HDPE Extruder 1',
  assetName: 'EXT1-Main',
  reasonName: 'Gearbox failure',
  span: '17 Oct 08:00–10:45',
  storedStart: '17 Oct 2026 08:00',
  storedEnd: '17 Oct 2026 10:45',
  duration: '2 h 45 min',
};

const LOSS: EventCaseFacts = {
  ...STOP,
  kind: 'Production loss',
  assetName: null,
  reasonName: null,
  span: '29 Oct 00:00 – 30 Oct 00:00',
  storedStart: '29 Oct 2026 00:00',
  storedEnd: '30 Oct 2026 00:00',
  duration: '24 h',
};

describe('page 20: prefills from the event (rulings 8, 9)', () => {
  it('the title names the unit, the reason (or the event kind) and the stored start with its year', () => {
    expect(eventCaseTitle(STOP)).toBe('HDPE Extruder 1 · Gearbox failure · 17 Oct 2026 08:00');
    expect(eventCaseTitle(LOSS)).toBe('HDPE Extruder 1 · Production loss · 29 Oct 2026 00:00');
  });

  it('the title is clipped to the 255 characters of the field', () => {
    expect(eventCaseTitle({ ...STOP, reasonName: 'x'.repeat(300) })).toHaveLength(255);
  });

  it('the problem statement starts with the event kind and keeps the stored dates', () => {
    expect(eventCaseProblem(STOP)).toBe(
      'Stop on HDPE Extruder 1, EXT1-Main from 17 Oct 2026 08:00 to 17 Oct 2026 10:45, 2 h 45 min. Reason recorded: Gearbox failure.',
    );
    expect(eventCaseProblem(LOSS)).toBe(
      'Production loss on HDPE Extruder 1 from 29 Oct 2026 00:00 to 30 Oct 2026 00:00, 24 h. No reason recorded yet.',
    );
  });

  it('an ongoing event reads "since … (ongoing)" without a duration', () => {
    const ongoing = { ...STOP, storedStart: '12 Nov 2026 07:27', storedEnd: null, duration: null };
    expect(eventCaseProblem(ongoing)).toBe('Stop on HDPE Extruder 1, EXT1-Main since 12 Nov 2026 07:27 (ongoing). Reason recorded: Gearbox failure.');
  });
});
