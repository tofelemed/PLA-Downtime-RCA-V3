import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { assertRevision } from '../common/concurrency/revision';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { scopedQuery } from '../common/query/scoped-query';
import { assertEffectiveDates } from '../domain/calendar/calendar-definition';
import {
  assertDayStartExists,
  assertNewCalendarRules,
} from '../domain/calendar/calendar-write-rules';
import {
  CalendarDefinition,
  Holiday,
  ScheduleExclusion,
  ShiftTemplate,
  WorkingInterval,
} from '../domain/calendar/calendar.types';
import { generateShifts } from '../domain/calendar/shift-generator';
import { addDays, normalizeTime } from '../domain/calendar/wall-clock';
import { PlantClock } from '../domain/time/plant-clock';
import {
  asUnprocessable,
  conflict,
  invalidReference,
  notFound,
} from './calendar-errors';
import { definitionOf } from './calendar-resolution';
import { assertCreatableFor, assertWritableVersion } from './calendar-scope';
import {
  assertDayStartConsistent,
  DayStartInput,
  dayStartOrDefault,
  lockPlantCalendars,
} from './day-start-guards';
import { CalendarVersion } from './entities/calendar-version.entity';
import { Site } from './entities/site.entity';
import {
  asPlantClockUnprocessable,
  loadPlantClock,
} from './plant-clock.service';
import { SitesService } from './sites.service';

/** Editable content of a calendar version (POST body; PATCH sends any subset). No zone: it is the plant's. */
export interface CalendarContent {
  operationalDayStart?: string;
  shiftTemplates: ShiftTemplate[];
  workingIntervals?: WorkingInterval[];
  holidays?: Holiday[];
  exclusions?: ScheduleExclusion[];
  effectiveFrom: string;
  effectiveTo?: string | null;
}

export type NewCalendarVersion = CalendarContent & {
  siteId?: string;
  unitId?: string;
};

/** Content with the plant zone and the day start filled in. */
type ResolvedContent = CalendarContent & {
  timezone: string;
  operationalDayStart: string;
};

/** Where a calendar version applies: its site and, for a unit override, its unit (null = the site calendar). */
export interface VersionScope {
  site: Site;
  unitId: string | null;
}

/** Two weeks cover every weekday: enough to find overlapping templates before anything is stored. */
const VALIDATION_DAYS = 14;

/**
 * Calendar versions (plan 2.1, CAL01): drafts are created per site (or per unit as an override) with
 * the next version number of that scope, validated by generating two weeks of instances, and edited
 * with If-Match. Published versions are immutable (409 `CALENDAR_VERSION_PUBLISHED`; the database
 * trigger refuses it too); publishing lives in `CalendarPublishService`.
 */
@Injectable()
export class CalendarVersionsService {
  constructor(
    @InjectRepository(CalendarVersion)
    private readonly versions: Repository<CalendarVersion>,
    private readonly sites: SitesService,
  ) {}

  async create(
    context: RequestContext,
    input: NewCalendarVersion,
  ): Promise<CalendarVersion> {
    const tenantId = requireTenantId(context);
    assertCreatableFor(context, tenantId, input.unitId);
    const site = await this.scopeSite(tenantId, input);
    const clock = await this.plantClock(tenantId);
    const scope = { site, unitId: input.unitId ?? null };
    const content = withPlantDefaults(input, clock, scope);
    assertValid(content);
    return this.versions.manager.transaction(async (manager) => {
      const unitId = input.unitId ?? null;
      await assertDayStartConsistent(
        manager,
        dayStartInput(content, { tenantId, siteId: site.id, unitId }),
      );
      const version = await nextVersion(manager, site.id, unitId);
      return manager.save(
        manager.create(CalendarVersion, {
          ...storedContent(content),
          tenantId,
          siteId: site.id,
          unitId,
          version,
          state: 'draft',
          createdBy: context.userId,
          updatedBy: context.userId,
        }),
      );
    });
  }

  /** A version of the caller's tenant; 404 for foreign or unknown ids. */
  async get(context: RequestContext, id: string): Promise<CalendarVersion> {
    const version = await scopedQuery(this.versions, 'v', { context })
      .andWhere('v.id = :id', { id })
      .getOne();
    if (!version) throw notFound('Calendar version');
    return version;
  }

  /** A version the caller may change: unit-limited callers only reach versions of their units. */
  async getWritable(
    context: RequestContext,
    id: string,
  ): Promise<CalendarVersion> {
    const version = await this.get(context, id);
    assertWritableVersion(context, version);
    return version;
  }

  async update(
    context: RequestContext,
    target: { id: string; expectedRevision: number },
    patch: Partial<CalendarContent>,
  ): Promise<CalendarVersion> {
    const current = await this.getWritable(context, target.id);
    const clock = await this.plantClock(current.tenantId);
    const site = await this.sites.resolve(current.tenantId, current.siteId);
    return this.versions.manager.transaction(async (manager) => {
      // the plant's calendar lock before the row lock, in the order publish takes them
      await lockPlantCalendars(manager, current.tenantId);
      const locked = await manager.findOneOrFail(CalendarVersion, {
        where: { id: current.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (locked.state === 'published') {
        throw conflict(
          'CALENDAR_VERSION_PUBLISHED',
          'a published calendar version is immutable; create a new version',
        );
      }
      assertRevision(locked.rowVersion, target.expectedRevision);
      const edited = { ...contentOf(locked), ...withoutUndefined(patch) };
      const content = withPlantDefaults(edited, clock, {
        site,
        unitId: locked.unitId,
      });
      assertValid(content);
      await assertDayStartConsistent(manager, dayStartInput(content, locked));
      Object.assign(locked, storedContent(content), {
        updatedBy: context.userId,
      });
      return manager.save(locked);
    });
  }

  /** The plant clock of the tenant; a plant without a zone is 422 PLANT_TIMEZONE_MISSING (A17b). */
  private plantClock(tenantId: string): Promise<PlantClock> {
    return asPlantClockUnprocessable(() =>
      loadPlantClock(this.versions.manager, tenantId),
    );
  }

  /** Site of the new version: the unit's site for an override (422 when `siteId` disagrees). */
  private async scopeSite(
    tenantId: string,
    input: NewCalendarVersion,
  ): Promise<Site> {
    if (!input.unitId) return this.sites.resolve(tenantId, input.siteId);
    const { site } = await this.sites.unitWithSite(tenantId, input.unitId);
    if (input.siteId && input.siteId !== site.id) {
      throw invalidReference('siteId', 'site of the unit');
    }
    return site;
  }
}

/**
 * 422 for anything the generator would refuse, found on two weeks from `effectiveFrom`: what every stored
 * version must keep meeting (a re-publication regenerates a stored version, A04).
 */
export function assertGenerates(content: ResolvedContent): void {
  asUnprocessable(() => {
    assertEffectiveDates(content.effectiveFrom, content.effectiveTo ?? null);
    generateShifts(definitionOfContent(content), {
      from: content.effectiveFrom,
      to: addDays(content.effectiveFrom, VALIDATION_DAYS - 1),
    });
  });
}

/**
 * `assertGenerates` plus the rules only new writes must meet (create, update, publishing a draft; A04):
 * exclusion instants with seconds, the day start on a shift start (T06) and outside a DST gap (Task 1.5).
 */
export function assertValid(content: ResolvedContent): void {
  assertGenerates(content);
  asUnprocessable(() => {
    const definition = definitionOfContent(content);
    assertNewCalendarRules(definition);
    assertDayStartExists(definition, content.effectiveFrom);
  });
}

/** What the day-start guards check of a version being written (Task 1.5). */
export function dayStartInput(
  content: ResolvedContent,
  scope: { tenantId: string; siteId: string; unitId: string | null },
): DayStartInput {
  return {
    tenantId: scope.tenantId,
    siteId: scope.siteId,
    unitId: scope.unitId,
    effectiveFrom: content.effectiveFrom,
    effectiveTo: content.effectiveTo ?? null,
    dayStart: content.operationalDayStart,
  };
}

function definitionOfContent(content: ResolvedContent): CalendarDefinition {
  return definitionOf(
    {
      operationalDayStart: content.operationalDayStart,
      shiftTemplates: content.shiftTemplates,
      workingIntervals: content.workingIntervals ?? [],
      holidays: content.holidays ?? [],
      exclusions: content.exclusions ?? [],
    },
    content.timezone,
  );
}

/**
 * The content a create or update checks (Task 1.4, T13; Task 1.5, T05). The zone is always the plant's (never
 * stored, P8 8.2c). A missing day start is the plant clock's on
 * `effectiveFrom` (the site calendar version in force then); before the plant has a published calendar
 * one must be named (422 OPERATIONAL_DAY_START_REQUIRED). The guards that need the database
 * (`assertDayStartConsistent`) run beside it in the write transaction; `scope` names where it applies.
 */
export function withPlantDefaults(
  input: CalendarContent,
  clock: PlantClock,
  scope: VersionScope,
): ResolvedContent {
  const operationalDayStart = dayStartOrDefault(input.operationalDayStart, {
    clock,
    effectiveFrom: input.effectiveFrom,
    siteId: scope.site.id,
  });
  return { ...input, timezone: clock.timeZone, operationalDayStart };
}

function storedContent(content: ResolvedContent): Partial<CalendarVersion> {
  return {
    operationalDayStart: content.operationalDayStart,
    shiftTemplates: content.shiftTemplates,
    workingIntervals: content.workingIntervals ?? [],
    holidays: content.holidays ?? [],
    exclusions: content.exclusions ?? [],
    effectiveFrom: content.effectiveFrom,
    effectiveTo: content.effectiveTo ?? null,
  };
}

/** The stored content of a version (the zone is added by `withPlantDefaults`). */
function contentOf(version: CalendarVersion): CalendarContent {
  return {
    operationalDayStart: normalizeTime(version.operationalDayStart),
    shiftTemplates: version.shiftTemplates,
    workingIntervals: version.workingIntervals ?? [],
    holidays: version.holidays ?? [],
    exclusions: version.exclusions ?? [],
    effectiveFrom: version.effectiveFrom,
    effectiveTo: version.effectiveTo,
  };
}

function withoutUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined),
  ) as Partial<T>;
}

/** Next version number of a site calendar or unit override, serialised by an advisory lock. */
async function nextVersion(
  manager: EntityManager,
  siteId: string,
  unitId: string | null,
): Promise<number> {
  await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
    `calendar_versions:${siteId}:${unitId ?? 'site'}`,
  ]);
  const row = await manager
    .createQueryBuilder(CalendarVersion, 'v')
    .select('COALESCE(MAX(v.version), 0)', 'max')
    .where(
      unitId ? 'v.unitId = :unitId' : 'v.siteId = :siteId AND v.unitId IS NULL',
      {
        siteId,
        unitId,
      },
    )
    .getRawOne<{ max: number | string }>();
  return Number(row?.max ?? 0) + 1;
}
