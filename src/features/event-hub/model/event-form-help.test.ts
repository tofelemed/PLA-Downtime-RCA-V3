import { describe, expect, it } from 'vitest';
import type { ProductionEventView } from '@/api/v2/types/events';
import { editTitleOf } from './edit-title';

describe('edit title (page 31 ruling 2)', () => {
  const event = (physicalType: string) => ({ unitId: 'u1', startTime: '2026-10-17T04:30:00.000Z', classification: { physicalType } }) as ProductionEventView;
  it('the stop and its start in the short plant form; other kinds keep their label', () => {
    // fix round 31.7: the date's parts are joined with non-breaking spaces, so the title never breaks inside it
    expect(editTitleOf(event('downtime'), () => 'HDPE Extruder 1', () => '17 Oct 08:00')).toBe('HDPE Extruder 1 · Stop from 17\u00a0Oct\u00a008:00');
    expect(editTitleOf(event('quality_loss'), () => 'HDPE Extruder 1', () => '17 Oct 08:00')).toBe('HDPE Extruder 1 · Quality loss from 17\u00a0Oct\u00a008:00');
    expect(editTitleOf(event('downtime'), () => 'HDPE Extruder 1', () => '17 Oct 2025 08:00')).toBe('HDPE Extruder 1 · Stop from 17\u00a0Oct\u00a02025\u00a008:00');
  });
});
