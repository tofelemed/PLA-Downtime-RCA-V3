import { grepSources, sourceFiles } from '../../test/support/source-scan';

/**
 * Task 1.5 (T05, T13): the calendar version in force owns the day start and the plant owns the zone. Nothing
 * reads the site's day-start copy, the site's zone copy or a calendar version's zone copy any more, except the
 * paths named here. `grepSources` skips specs, so the pattern never matches this file (B-1.5 b).
 */
const COPY_READERS =
  /site\??\.operationalDayStart|sites"?\."?operational_day_start|\bs"?\."?operational_day_start\b|"?operational_day_start"?[^;`]{0,200}\bFROM "?sites"?(?!\w)|site\??\.timezone\b|version\??\.timezone\b|\b(?:cv|s)"?\."?timezone\b|loadPlantDay|DEFAULT_OPERATIONAL_DAY_START/;

const EXCEPT = [
  'src/database/migrations/',
  'src/calendar/entities/',
  // a version's own zone and day start generate its shifts; every new version's zone is the plant's (1.4)
  'src/domain/calendar/shift-generator.ts',
  'src/calendar/calendar-resolution.ts',
  // shows the version's own stored zone
  'src/v2/calendars/calendar-v2.view.ts',
  // dead code, deleted in P8.1
  'src/periods/external-reports.service.ts',
  // `defaultSiteOf` zone: its readers move to the plant clock in Task 1.6 (month-close policy default) and
  // Task 1.7 (month-context 'current' branch)
  'src/close/close-calendar.ts',
  // owner Task 1.7: `monthFor('current')` takes the month of `clock.operationalDateAt(now)`
  'src/close/month-context.ts',
  // owner Task 1.6: the month-close policy default loses its zone input (`workflow-policies.service.ts:108-123`)
  'src/close/workflow-policies.service.ts',
  // owner P2 Task 2.4b: MONTH_SQL is the FX period-average month (T11), deleted with the average window
  'src/valuation/valuation-context.loader.ts',
];

describe('time owners (Task 1.5)', () => {
  it('nothing reads the site day-start copy or the site/calendar zone copies any more', () => {
    expect(sourceFiles()).toContain('src/main.ts');
    expect(grepSources(COPY_READERS, { except: EXCEPT })).toEqual([]);
  });

  it('the pattern catches every form of the copies it forbids', () => {
    const forms = [
      'site.operationalDayStart',
      'scope.site.timezone',
      'site?.timezone ?? tenant',
      'version.timezone',
      'coalesce(cv."timezone", s."timezone")',
      '"sites"."operational_day_start"',
      's."operational_day_start"',
      'SELECT "operational_day_start" FROM "sites"',
      'SELECT "timezone", "operational_day_start"::text AS "day_start" FROM "sites"\n WHERE "is_default"',
      'loadPlantDay(manager, tenantId)',
      'DEFAULT_OPERATIONAL_DAY_START',
    ];
    for (const form of forms) expect(form).toMatch(COPY_READERS);
    expect('changes.timezone').not.toMatch(COPY_READERS);
    expect('clock.timeZone').not.toMatch(COPY_READERS);
    // a calendar version's own day start is the owner, even beside a join to sites
    expect(
      `to_char(v."operational_day_start", 'HH24:MI') FROM "calendar_versions" v JOIN "sites" s`,
    ).not.toMatch(COPY_READERS);
  });
});
