import { describe, expect, it } from 'vitest';
import { assetText, badActorEventsHref, bandSummary, excludedPeriodsNote, firedText, reviewWindowDates, reviewWindowText } from './bad-actor-model';

describe('bad-actor review (QA re-test 19 Oct)', () => {
  it('names the window by its inclusive plant dates (the server end is the next local midnight)', () => {
    const window = { from: '2026-08-02T20:30:00.000Z', to: '2026-10-31T20:30:00.000Z' };
    expect(reviewWindowDates(window, { timeZone: 'Asia/Tehran' })).toBe('2026-08-03 – 2026-10-31');
    expect(reviewWindowDates(window, { timeZone: 'Asia/Tehran', calendar: 'persian' })).toMatch(/^1405\/05\/12 – 1405\/08\/09$/);
  });

  it('N7: periods no approved plan covers are named apart, not counted as "not approved yet" (page 21 ruling 21.4 words)', () => {
    const base = { valuationStatus: 'provisional' as const, periods: 8, approvedPeriods: 3 };
    expect(excludedPeriodsNote({ ...base, uncoveredPeriods: 5 })).toBe('5 periods not included because no approved plan or declared target covers them');
    expect(excludedPeriodsNote({ ...base, uncoveredPeriods: 4 })).toBe(
      '1 of 8 periods not approved yet, so their loss is not included; 4 periods not included because no approved plan or declared target covers them',
    );
    expect(excludedPeriodsNote({ ...base, approvedPeriods: 7, uncoveredPeriods: 1 })).toBe('1 period not included because no approved plan or declared target covers it');
    expect(excludedPeriodsNote({ ...base, uncoveredPeriods: 0 })).toBe('5 of 8 periods not approved yet, so their loss is not included');
    expect(excludedPeriodsNote({ valuationStatus: 'approved', periods: 3, approvedPeriods: 3, uncoveredPeriods: 0 })).toBe('');
  });

  it('P5 review I2: under a product filter the counts are the window’s periods of every product, and the note says so', () => {
    const base = { valuationStatus: 'provisional' as const, periods: 30, approvedPeriods: 18, uncoveredPeriods: 0, productFilterBasis: 'lines' as const };
    expect(excludedPeriodsNote(base)).toBe('12 of 30 periods of the window (every product, not only the selected ones) not approved yet, so their loss is not included');
    expect(excludedPeriodsNote({ ...base, productFilterBasis: null })).toBe('12 of 30 periods not approved yet, so their loss is not included');
  });

  it('a row opens the asset’s unplanned stops of the review window in the Event Hub', () => {
    const href = badActorEventsHref({ assetId: 'a1' }, { from: '2026-08-02T20:30:00.000Z', to: '2026-10-31T20:30:00.000Z' });
    const url = new URL(href, 'http://x');
    expect(url.pathname).toBe('/events');
    expect(url.searchParams.get('assets')).toBe('a1');
    expect(url.searchParams.get('classes')).toBe('unplanned');
    expect(url.searchParams.get('to')).toBe('2026-10-31T20:30:00.000Z');
  });
});

describe('page 21: dates and names in the plant short form (rulings 21.6, 21.9, S8)', () => {
  const window = { from: '2026-08-02T20:30:00.000Z', to: '2026-10-31T20:30:00.000Z' };

  it('the review window reads its inclusive plant days in the short form; a Persian plant reads Jalali days', () => {
    expect(reviewWindowText(window, { timeZone: 'Asia/Tehran' })).toBe('3 Aug – 31 Oct 2026');
    expect(reviewWindowText(window, { timeZone: 'Asia/Tehran', calendar: 'persian' })).toBe('12 Mordad – 9 Aban 1405');
    expect(reviewWindowText({ from: '2026-12-31T20:30:00.000Z', to: '2027-03-31T20:30:00.000Z' }, { timeZone: 'Asia/Tehran' })).toBe('1 Jan – 31 Mar 2027');
  });

  it('role check #5: production days from 06:00 end at the exclusive 1 Jan 06:00, read "3 Oct – 31 Dec 2026"', () => {
    expect(reviewWindowText({ from: '2026-10-03T02:30:00.000Z', to: '2027-01-01T02:30:00.000Z' }, { timeZone: 'Asia/Tehran' })).toBe('3 Oct – 31 Dec 2026');
  });

  it('an asset reads "CODE · Name"; code only or name only alone; neither "Unknown asset"', () => {
    expect(assetText({ assetCode: 'EXT-1', assetName: 'Extruder' })).toBe('EXT-1 · Extruder');
    expect(assetText({ assetCode: 'EXT-1', assetName: null })).toBe('EXT-1');
    expect(assetText({ assetCode: null, assetName: 'Extruder' })).toBe('Extruder');
    expect(assetText({ assetCode: null, assetName: null })).toBe('Unknown asset');
  });

  it('the firing reads "Fired <day month> <time>" on the plant clock; none without a firing', () => {
    expect(firedText({ firedAt: '2027-03-21T13:00:00.000Z' }, { timeZone: 'Asia/Tehran' })).toBe('Fired 21 Mar 16:30');
    expect(firedText({ firedAt: null }, { timeZone: 'Asia/Tehran' })).toBeNull();
  });

  it('the band summary reads the month, the grouping and the top in their options’ words', () => {
    expect(bandSummary({ month: '2026-11', groupBy: 'asset', rankBy: 'quantity', limit: 5 }, 'November 2026')).toBe('November 2026 · By asset · Top 5');
    expect(bandSummary({ month: '2026-11', groupBy: 'failure_mode', rankBy: 'stops', limit: 20 }, 'November 2026')).toBe('November 2026 · By asset and failure mode · Top 20');
  });
});
