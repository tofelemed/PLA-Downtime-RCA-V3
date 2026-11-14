import { describe, expect, it } from 'vitest';
import type { ProductionEventView } from '@/api/v2/types/events';
import { editTitleOf } from './edit-title';
import { eventFormHelp } from './event-form-help';

describe('About recording an event (page 31 ruling 29)', () => {
  it('parts in order, under the eyebrow "Event"', () => {
    const help = eventFormHelp({ zone: 'Asia/Tehran' });
    expect(help.eyebrow).toBe('Event');
    expect(help.title).toBe('About recording an event');
    expect(help.sections.map((section) => section.heading)).toEqual([
      'What this form records', 'Times', 'Coding', 'Classification and impact', 'Origin', 'Failure detail', 'Source fields', 'Drafts and leaving', 'Impacted periods', 'Saving',
    ]);
  });

  it('names the zone, the change proposal and equivalent downtime; no internal words', () => {
    const text = eventFormHelp({ zone: 'Asia/Tehran' }).sections.map((section) => String(section.text)).join(' ');
    expect(text).toContain('On the plant clock (Asia/Tehran)');
    expect(text).toContain('change proposal');
    expect(text).toContain('equivalent downtime');
    expect(text).not.toMatch(/\b(server|payload|PATCH|DTO|impactMode)\b/);
  });
});

describe('edit title (page 31 ruling 2)', () => {
  const event = (physicalType: string) => ({ unitId: 'u1', startTime: '2026-10-17T04:30:00.000Z', classification: { physicalType } }) as ProductionEventView;
  it('the stop and its start in the short plant form; other kinds keep their label', () => {
    // fix round 31.7: the date's parts are joined with non-breaking spaces, so the title never breaks inside it
    expect(editTitleOf(event('downtime'), () => 'HDPE Extruder 1', () => '17 Oct 08:00')).toBe('HDPE Extruder 1 · Stop from 17\u00a0Oct\u00a008:00');
    expect(editTitleOf(event('quality_loss'), () => 'HDPE Extruder 1', () => '17 Oct 08:00')).toBe('HDPE Extruder 1 · Quality loss from 17\u00a0Oct\u00a008:00');
    expect(editTitleOf(event('downtime'), () => 'HDPE Extruder 1', () => '17 Oct 2025 08:00')).toBe('HDPE Extruder 1 · Stop from 17\u00a0Oct\u00a02025\u00a008:00');
  });
});
