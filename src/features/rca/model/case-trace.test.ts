import { describe, expect, it } from 'vitest';
import type { RcaLinkView } from '@/api/v2/types/rca';
import {
  linkTargetText,
  lossLineCauseHref,
  lossLineTargetText,
  NO_CAUSE_STOP,
  occurrenceFirstStopHref,
  occurrenceTargetText,
  triggerLinkOf,
  triggerText,
  type TraceFormat,
} from './case-trace';

const FORMAT: TraceFormat = {
  quantity: (value, uom) => `${Number(value).toFixed(2)} ${uom ?? ''}`.trim(),
  shortDateTime: (iso) => (iso === '2026-10-17T04:30:00Z' ? '17 Oct 08:00' : iso),
  shortSpan: (start, end) => (start === '2026-10-17T04:30:00Z' && end === '2026-10-17T05:30:00Z' ? '17 Oct 08:00–09:00' : `${start}–${end}`),
  number: String,
};

const link = (patch: Partial<RcaLinkView>): RcaLinkView => ({
  id: 'l1', rcaId: 'c1', linkType: 'event', targetId: 'e1', targetRevision: 1, unitId: 'u-1', source: 'user', linkedBy: null,
  linkedAt: '2026-10-18T14:20:00Z', reason: null, evidence: null, ...patch,
});

const LOSS_LINE = {
  kind: 'loss_line',
  line: { id: 'line-1', kind: 'availability', quantity: '28', uom: 't', causeEventId: 'e1', segmentStart: '2026-10-17T04:30:00Z', segmentEnd: '2026-10-17T05:30:00Z' },
};

describe('page 19: the investigation trace texts (ruling 4, Ask 5 A)', () => {
  it('the trigger names the stop and its start, from the stored package', () => {
    expect(triggerText(link({ evidence: { event: { physicalType: 'downtime', start: '2026-10-17T04:30:00Z' } } }), FORMAT)).toBe('Stop · 17 Oct 08:00');
    expect(triggerText(link({ evidence: { event: { physicalType: 'downtime' } } }), FORMAT)).toBe('Stop');
    expect(triggerText(link({ evidence: null }), FORMAT)).toBe('Event');
  });

  it('a loss-line link names its line: kind, quantity and span', () => {
    expect(lossLineTargetText(LOSS_LINE, FORMAT)).toBe('Availability loss · 28.00 t · 17 Oct 08:00–09:00');
    expect(lossLineTargetText({ kind: 'loss_line' }, FORMAT)).toBeNull();
    expect(lossLineTargetText(null, FORMAT)).toBeNull();
  });

  it('a loss line opens its cause stop, or says why it cannot', () => {
    expect(lossLineCauseHref(LOSS_LINE)).toBe('/events/e1');
    expect(lossLineCauseHref({ line: { ...LOSS_LINE.line, causeEventId: null } })).toBeNull();
    expect(NO_CAUSE_STOP).toBe('No cause stop: a period line');
  });

  it('an occurrence names its stops and opens the first', () => {
    const evidence = { kind: 'occurrence', eventIds: ['a', 'b', 'c'] };
    expect(occurrenceTargetText(evidence, FORMAT)).toBe('Occurrence · 3 stops');
    expect(occurrenceTargetText({ eventIds: ['a'] }, FORMAT)).toBe('Occurrence · 1 stop');
    expect(occurrenceFirstStopHref(evidence)).toBe('/events/a');
    expect(occurrenceFirstStopHref({ eventIds: [] })).toBeNull();
    expect(occurrenceTargetText(null, FORMAT)).toBe('Occurrence');
  });

  it('the trigger is still the first event linked (unchanged)', () => {
    const later = link({ id: 'l2', targetId: 'e2', linkedAt: '2026-10-19T00:00:00Z' });
    const first = link({ id: 'l1', targetId: 'e1', linkedAt: '2026-10-18T00:00:00Z' });
    const line = link({ id: 'l3', linkType: 'loss_line', targetId: 'line-1', linkedAt: '2026-10-17T00:00:00Z' });
    expect(triggerLinkOf([later, line, first])).toEqual({ trigger: first, others: 1 });
  });
});

describe('page 19 phase F: a link target in words (ruling 39)', () => {
  it('names every link type; a loss line without its line reads "Approved loss line"', () => {
    expect(linkTargetText(link({ evidence: { event: { physicalType: 'downtime', start: '2026-10-17T04:30:00Z' } } }), FORMAT)).toBe('Stop · 17 Oct 08:00');
    expect(linkTargetText(link({ linkType: 'loss_line', evidence: LOSS_LINE }), FORMAT)).toBe('Availability loss · 28.00 t · 17 Oct 08:00–09:00');
    expect(linkTargetText(link({ linkType: 'loss_line', evidence: null }), FORMAT)).toBe('Approved loss line');
    expect(linkTargetText(link({ linkType: 'occurrence', evidence: { eventIds: ['a', 'b'] } }), FORMAT)).toBe('Occurrence · 2 stops');
    expect(linkTargetText(link({ linkType: 'work_order', targetId: 'WO-7' }), FORMAT)).toBe('Work order WO-7');
  });
});
