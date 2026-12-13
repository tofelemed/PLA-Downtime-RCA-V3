import { describe, expect, it } from 'vitest';
import { V2ApiError } from '@/api/v2/errors';
import { describeError } from './describe-error';

const refusal = (code: string, message: string) =>
  new V2ApiError(422, { code, message, fieldErrors: [], correlationId: 'c-1', retryable: false });

/** Task 1.5 fix round 1: a calendar refusal reads as guidance, never as the generic "Some values were not accepted". */
describe('calendar refusals in plain language', () => {
  it('without the plant’s site calendar: "Publish the plant calendar first"', () => {
    const friendly = describeError(refusal('NO_PUBLISHED_CALENDAR', 'publish the plant’s site calendar first'));
    expect(friendly.title).toBe('Publish the plant calendar first');
    expect(friendly.message).toContain('names the production day');
  });

  it('unit calendars in the way: the title, then the server’s reason naming each unit and its day start', () => {
    const reason =
      'unit calendars start the production day at another time from 2027-05-01: Extruder1 (EXT1) at 06:00. One production day per plant: end this site calendar before they apply (a unit calendar cannot be ended yet)';
    const friendly = describeError(refusal('DAY_START_DIFFERS_FROM_UNIT_OVERRIDE', reason));
    expect(friendly.title).toBe('Unit calendars start the day at another time');
    expect(friendly.message).toContain('Extruder1 (EXT1) at 06:00');
    expect(friendly.title).not.toBe('Some values were not accepted');
  });

  it('the shift-boundary, daylight-saving and site refusals have their own titles', () => {
    expect(describeError(refusal('DAY_START_OFF_SHIFT_BOUNDARY', 'the operational day must start when a shift starts (06:00 on Thursday)')).title).toBe('The day must start when a shift starts');
    expect(describeError(refusal('DAY_START_IN_DST_GAP', 'the operational day start 02:30 does not exist on 2026-03-08')).title).toBe('That day start does not exist on the daylight-saving day');
    const site = describeError(refusal('DAY_START_DIFFERS_FROM_SITE', 'the site calendar of HDPE plant starts the production day at 06:00 from 2027-06-01, not 07:00. A unit calendar starts its day with the site: use 06:00'));
    expect(site.title).toBe('The plant has one production day');
    expect(site.message).toContain('use 06:00');
  });

  it('crew rotations (7.2b): an overlap shows the server’s clash text; a started rotation says to end it', () => {
    const overlap = describeError(new V2ApiError(409, { code: 'CREW_ROTATION_OVERLAP', message: 'Crew B already works the Day shift on 2026-11-09', fieldErrors: [], correlationId: 'c-2', retryable: false }));
    expect(overlap.title).toBe('Another rotation already covers these shifts');
    expect(overlap.message).toContain('Crew B already works the Day shift on 2026-11-09');
    const started = describeError(new V2ApiError(409, { code: 'ROTATION_STARTED', message: 'the rotation has started', fieldErrors: [], correlationId: 'c-3', retryable: false }));
    expect(started.title).toBe('The rotation has started');
  });
});
