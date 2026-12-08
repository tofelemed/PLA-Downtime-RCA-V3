import { CalendarVersion } from '../../calendar/entities/calendar-version.entity';
import {
  LEGACY_DAILY_CALENDAR_REASON,
  publishedAgainReason,
  publishingPolicyVersions,
} from './calendar-published-with';
import { toCalendarVersionView } from './calendar-v2.view';

const at = (iso: string) => new Date(iso);

const daily = {
  id: 'cal-daily',
  unitId: 'u1',
  republishReason: LEGACY_DAILY_CALENDAR_REASON,
  publishedAt: at('2026-10-27T11:41:46.682Z'),
};

const policy = (
  version: number,
  approvedAt: string,
  unitId: string | null,
) => ({
  version,
  unitId,
  approvedAt: at(approvedAt),
});

// owner D27, UI review 52.2: a calendar version says in words how it was published; never the stored code
describe('calendar version: how it was published', () => {
  it('a daily calendar names the loss accounting policy version whose approval published it', () => {
    const versions = publishingPolicyVersions(
      [daily],
      [
        policy(1, '2026-10-27T10:47:00.021Z', null),
        policy(2, '2026-10-27T11:41:46.358Z', null),
        policy(3, '2026-10-27T13:06:32.762Z', null),
      ],
    );
    expect(versions.get('cal-daily')).toBe(2);
  });

  it("only policies of the calendar's unit or of every unit count", () => {
    const versions = publishingPolicyVersions(
      [daily],
      [
        policy(4, '2026-10-27T11:00:00Z', 'u1'),
        policy(9, '2026-10-27T11:41:46.500Z', 'other-unit'),
      ],
    );
    expect(versions.get('cal-daily')).toBe(4);
  });

  it('a calendar a person published, a draft, or one with no earlier approval has no policy version', () => {
    const versions = publishingPolicyVersions(
      [
        { ...daily, id: 'by-hand', republishReason: null },
        { ...daily, id: 'draft', publishedAt: null },
        { ...daily, id: 'early', publishedAt: at('2026-10-01T00:00:00Z') },
      ],
      [policy(2, '2026-10-27T11:41:46.358Z', null)],
    );
    expect(versions.size).toBe(0);
  });

  it('the reason of a re-publish is shown; the daily calendar marker is a code, never a reason', () => {
    expect(publishedAgainReason('Holiday added after the plan review')).toBe(
      'Holiday added after the plan review',
    );
    expect(publishedAgainReason(LEGACY_DAILY_CALENDAR_REASON)).toBeNull();
    expect(publishedAgainReason('  ')).toBeNull();
    expect(publishedAgainReason(null)).toBeNull();
  });

  it('the view sends both additive fields', () => {
    const row = Object.assign(new CalendarVersion(), {
      id: 'cal-daily',
      siteId: 's1',
      unitId: 'u1',
      version: 2,
      state: 'published',
      operationalDayStart: '00:00:00',
      shiftTemplates: [],
      workingIntervals: [],
      holidays: [],
      exclusions: [],
      effectiveFrom: '2026-10-28',
      effectiveTo: null,
      publishedBy: 'reza',
      publishedAt: daily.publishedAt,
      republishReason: LEGACY_DAILY_CALENDAR_REASON,
      createdBy: 'reza',
      rowVersion: 3,
      createdAt: at('2026-10-27T11:41:46Z'),
      updatedAt: at('2026-10-27T11:41:47Z'),
    });
    const view = toCalendarVersionView(row, {
      plantZone: 'Asia/Tehran',
      inForce: true,
      superseded: false,
      publishedWithPolicyVersion: 2,
    });
    expect(view.timezone).toBe('Asia/Tehran');
    expect(view.publishedWithPolicyVersion).toBe(2);
    expect(view.publishedAgainReason).toBeNull();
    expect(view.republishReason).toBe(LEGACY_DAILY_CALENDAR_REASON);
    const byHand = toCalendarVersionView(
      { ...row, republishReason: 'Holiday added' },
      {
        plantZone: 'Asia/Tehran',
        inForce: false,
        superseded: false,
        publishedWithPolicyVersion: null,
      },
    );
    expect(byHand.publishedWithPolicyVersion).toBeNull();
    expect(byHand.publishedAgainReason).toBe('Holiday added');
  });
});
