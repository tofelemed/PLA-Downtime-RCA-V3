import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Repository } from 'typeorm';
import { CalendarPublishService } from '../../calendar/calendar-publish.service';
import { versionOn } from '../../calendar/calendar-resolution';
import { CalendarVersionsService } from '../../calendar/calendar-versions.service';
import { lockPlantCalendars } from '../../calendar/day-start-guards';
import { CalendarVersion } from '../../calendar/entities/calendar-version.entity';
import { Site } from '../../calendar/entities/site.entity';
import {
  asPlantClockUnprocessable,
  loadPlantClock,
} from '../../calendar/plant-clock.service';
import { SitesService } from '../../calendar/sites.service';
import { RequestContext } from '../../common/context/request-context';
import { appConfig } from '../../config/app-config';
import {
  addDays,
  normalizeTime,
  wallOfDate,
} from '../../domain/calendar/wall-clock';
import { PlantClock } from '../../domain/time/plant-clock';
import { wallInstant } from '../../domain/time/wall-instant';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { parseLossAccounting } from '../../periods/loss-accounting-policy';
import { PeriodMaterializerService } from '../../periods/period-materializer.service';
import {
  latestApprovedPeriodDate,
  retireOpenPeriods,
  RetirementResult,
} from './loss-accounting-period-retirement';
import {
  cutInstances,
  cutPeriods,
  DAILY_CALENDAR_MARKER,
  DAILY_SHIFT_NAME,
  dailyDayStartOf,
  isDailyDraft,
  pendingDailyCalendar,
  PeriodCut,
  switchOf,
  SwitchCut,
  unitsOnSiteCalendar,
} from './loss-accounting-switch';

/** The plant clock; a plant without a zone is 422 PLANT_TIMEZONE_MISSING (Task 1.4, A17b). */
const plantClockOf = (manager: EntityManager, tenantId: string) =>
  asPlantClockUnprocessable(() => loadPlantClock(manager, tenantId));

/**
 * The production day an instant falls on and its day start, both from the plant clock (Task 1.5: the calendar
 * version in force owns the day start); a plant without a published site calendar is 422 NO_PUBLISHED_CALENDAR.
 */
const productionDayOf = (clock: PlantClock, instant: Date) =>
  asPlantClockUnprocessable(() => {
    const date = clock.operationalDateAt(instant);
    return { date, dayStart: clock.dayStartOn(date).dayStart };
  });

/** No unit has this id: versionOn then sees the site calendar only. */
const NO_UNIT = '00000000-0000-0000-0000-000000000000';

/** What approving a day-grain version does to the calendar. */
export interface DailyCalendarPlan {
  site: Site;
  /** the plant clock: its zone is the zone of every date and boundary here (Task 1.4) */
  clock: PlantClock;
  /** the unit override scope; null = the site calendar */
  scopeUnitId: string | null;
  unitIds: string[];
  /** day start of the daily calendar: the plant clock's on `effectiveFrom` */
  dayStart: string;
  /** first operational date of the daily calendar (the switch date; can be later than the policy's) */
  effectiveFrom: string;
  /** first instant of the daily calendar; null = a daily calendar was already in force (nothing to cut) */
  switchStart: Date | null;
  /** the published daily calendar already in force (a retry after a partial failure); null = to be published */
  existingVersionId: string | null;
}

export interface DailyCalendarResult extends RetirementResult {
  calendarVersionId: string;
  effectiveFrom: string;
  /** old-calendar periods ended at the switch */
  clippedPeriods: number;
  createdPeriods: number;
}

/**
 * Day-grain loss accounting (declared mode, D12): approving such a version publishes a daily calendar —
 * one 24 h shift from the plant's day start — for the policy's scope, so the period materializer creates
 * one period per day. The day start is the plant clock's (the calendar version in force, Task 1.5). It
 * starts at the first production day on or after the effective date that cuts no calculated period
 * (`switchOf`): old-calendar instances and open periods from there on are removed and the ones crossing
 * it end there (`loss-accounting-switch.ts`).
 */
@Injectable()
export class LossAccountingCalendarService {
  constructor(
    private readonly sites: SitesService,
    private readonly calendars: CalendarVersionsService,
    private readonly publisher: CalendarPublishService,
    private readonly periods: PeriodMaterializerService,
    @InjectRepository(CalendarVersion)
    private readonly versions: Repository<CalendarVersion>,
  ) {}

  /**
   * What a day-grain approval does, or null for shift grain. A daily calendar already in force (an earlier
   * policy, or a retry after a partial failure), or this path's own one of the scope with the same day
   * start that starts later (a settings-only version after a switch), is reused and the period
   * replacement still runs (idempotent), so a retry converges. Otherwise 422 EFFECTIVE_DATE_TOO_EARLY when a period with an
   * approved revision starts on or after the effective date.
   */
  async plan(
    manager: EntityManager,
    row: AccountingPolicy,
    effectiveFrom: Date,
  ): Promise<DailyCalendarPlan | null> {
    const body = parseLossAccounting(row.body);
    const stored = row.body as { grain?: unknown };
    if (stored.grain !== 'day') return null;
    const scopeUnitId = body.legacyAccountingUnitId ?? row.unitId;
    const site = scopeUnitId
      ? (await this.sites.unitWithSite(row.tenantId, scopeUnitId)).site
      : await this.sites.defaultSite(row.tenantId);
    const clock = await plantClockOf(manager, row.tenantId);
    const { date, dayStart } = await productionDayOf(clock, effectiveFrom);
    const unitIds = scopeUnitId
      ? [scopeUnitId]
      : await unitsOnSiteCalendar(
          manager,
          { tenantId: row.tenantId, unitIds: await this.sites.unitIdsOf(site) },
          date,
        );
    const base: DailyCalendarPlan = {
      site,
      clock,
      scopeUnitId,
      unitIds,
      dayStart,
      effectiveFrom: date,
      switchStart: null,
      existingVersionId: null,
    };
    const inForce = await this.dailyInForce(manager, base);
    if (inForce) return this.adopt(base, inForce);
    await this.assertNotTooEarly(manager, base);
    return this.planSwitch(manager, base);
  }

  /**
   * All in the approval transaction, so a failure (or 409 SWITCH_CROSSES_CALCULATION) changes nothing but
   * the marked draft: cuts the old calendar at the switch, publishes the daily calendar, retires the open
   * periods it replaces and creates the daily periods.
   */
  async apply(
    context: RequestContext,
    manager: EntityManager,
    plan: DailyCalendarPlan,
    policyVersion: number,
  ): Promise<DailyCalendarResult> {
    const calendarVersionId =
      plan.existingVersionId ?? (await this.draftFor(context, plan));
    // the plant lock before the cuts' row and per-unit locks, the order of a plain publish (no 40P01);
    // after the draft, which is written in its own transaction
    await lockPlantCalendars(manager, plan.site.tenantId);
    const cut = plan.switchStart
      ? await this.cutOldCalendar(manager, plan, calendarVersionId, context)
      : { retired: 0, clippedPeriods: 0 };
    if (!plan.existingVersionId) {
      const reason = `loss_accounting policy v${policyVersion}`;
      const regenerateFrom = this.regenerateFrom(plan);
      await this.publisher.publish(
        context,
        calendarVersionId,
        { reason, regenerateFrom },
        manager,
      );
    }
    const retirement = await retireOpenPeriods(manager, {
      tenantId: plan.site.tenantId,
      unitIds: plan.unitIds,
      calendarVersionId,
      fromDate: plan.effectiveFrom,
    });
    const created = await this.periods.materialize(manager, {
      tenantId: plan.site.tenantId,
      unitIds: plan.unitIds,
      // two days back covers any UTC offset and an operational day starting early
      from: new Date(wallOfDate(addDays(plan.effectiveFrom, -2))),
      to: new Date(),
    });
    return {
      retired: retirement.retired + cut.retired,
      keptInstances: retirement.keptInstances,
      calendarVersionId,
      effectiveFrom: plan.effectiveFrom,
      clippedPeriods: cut.clippedPeriods,
      createdPeriods: created.created,
    };
  }

  /** The switch after the last calculated period; a daily calendar an earlier attempt published there is reused. */
  private async planSwitch(
    manager: EntityManager,
    base: DailyCalendarPlan,
  ): Promise<DailyCalendarPlan> {
    const scope = {
      tenantId: base.site.tenantId,
      unitIds: base.unitIds,
      clock: base.clock,
    };
    const found = await asPlantClockUnprocessable(() =>
      switchOf(manager, scope, base.effectiveFrom),
    );
    const planned: DailyCalendarPlan = {
      ...base,
      dayStart: base.clock.dayStartOn(found.date).dayStart,
      effectiveFrom: found.date,
      switchStart: found.start,
    };
    const published = await this.dailyInForce(manager, planned);
    return published ? this.adopt(base, published) : planned;
  }

  /**
   * Reuses a daily calendar in force, with its own day start (Task 1.5 fix round 1: a settings-only version
   * never re-switches the day start of a daily calendar, e.g. HDPE-TRAIN's 00:00 Extruder1 calendar under the
   * 06:00 site, until Task 4.8 retires this mechanism). One this path published (marker) gets its cut again
   * from its own start (idempotent: nothing is left to cut after a completed approval); another daily calendar
   * keeps the earlier behaviour (overlapping open periods are replaced, nothing is cut).
   */
  private adopt(
    base: DailyCalendarPlan,
    version: CalendarVersion,
  ): DailyCalendarPlan {
    const existingVersionId = version.id;
    const dayStart = normalizeTime(version.operationalDayStart);
    if (version.republishReason !== DAILY_CALENDAR_MARKER)
      return { ...base, dayStart, existingVersionId };
    const zone = base.clock.timeZone;
    const switchStart = wallInstant(version.effectiveFrom, dayStart, zone);
    return {
      ...base,
      dayStart,
      effectiveFrom: version.effectiveFrom,
      switchStart,
      existingVersionId,
    };
  }

  /** Periods first (lock, history check, retire, clip), then the instances: the old calendar ends at the switch. */
  private async cutOldCalendar(
    manager: EntityManager,
    plan: DailyCalendarPlan,
    calendarVersionId: string,
    context: RequestContext,
  ): Promise<PeriodCut> {
    if (!plan.switchStart) return { retired: 0, clippedPeriods: 0 };
    const cut: SwitchCut = {
      tenantId: plan.site.tenantId,
      unitIds: plan.unitIds,
      start: plan.switchStart,
      calendarVersionId,
    };
    const periods = await cutPeriods(manager, cut);
    await cutInstances(manager, {
      ...cut,
      zone: plan.clock.timeZone,
      actorId: context.userId,
    });
    return periods;
  }

  /** The marked draft a failed earlier attempt left behind (moved to the switch date), else a new marked draft. */
  private async draftFor(
    context: RequestContext,
    plan: DailyCalendarPlan,
  ): Promise<string> {
    const drafts = await this.versions.find({
      where: {
        tenantId: plan.site.tenantId,
        siteId: plan.site.id,
        unitId: plan.scopeUnitId ?? IsNull(),
        state: 'draft',
      },
      order: { version: 'DESC' },
    });
    const orphan = drafts.find(
      (v) =>
        isDailyDraft(v, plan.dayStart) && v.timezone === plan.clock.timeZone,
    );
    if (!orphan) return this.createDraft(context, plan);
    if (orphan.effectiveFrom !== plan.effectiveFrom) {
      await this.calendars.update(
        context,
        { id: orphan.id, expectedRevision: orphan.rowVersion },
        { effectiveFrom: plan.effectiveFrom },
      );
    }
    return orphan.id;
  }

  private async createDraft(
    context: RequestContext,
    plan: DailyCalendarPlan,
  ): Promise<string> {
    const draft = await this.calendars.create(context, {
      siteId: plan.site.id,
      unitId: plan.scopeUnitId ?? undefined,
      timezone: plan.clock.timeZone,
      operationalDayStart: plan.dayStart,
      shiftTemplates: [
        {
          name: DAILY_SHIFT_NAME,
          startLocal: plan.dayStart,
          endLocal: plan.dayStart,
        },
      ],
      effectiveFrom: plan.effectiveFrom,
      effectiveTo: null,
    });
    // committed with the draft's own creation, so a rolled-back approval leaves a draft it can find again
    await this.versions.update(draft.id, {
      republishReason: DAILY_CALENDAR_MARKER,
    });
    return draft.id;
  }

  /** The effective date, but not further back than a publication generates past dates ("today" of the plant clock). */
  private regenerateFrom(plan: DailyCalendarPlan): string {
    const today = plan.clock.operationalDateAt(new Date());
    const earliest = addDays(today, -appConfig().CALENDAR_BACKFILL_DAYS);
    return plan.effectiveFrom > earliest ? plan.effectiveFrom : earliest;
  }

  /**
   * A published, open-ended version in force on the date that already is one 24 h shift per day (whatever its
   * day start), else this path's own daily calendar of the scope that starts later (`pendingDailyCalendar`).
   */
  private async dailyInForce(
    manager: EntityManager,
    plan: DailyCalendarPlan,
  ): Promise<CalendarVersion | null> {
    const published = await manager.find(CalendarVersion, {
      where: {
        tenantId: plan.site.tenantId,
        siteId: plan.site.id,
        state: 'published',
      },
    });
    const inForce = plan.scopeUnitId
      ? versionOn(published, plan.scopeUnitId, plan.effectiveFrom)
      : versionOn(
          published.filter((v) => v.unitId === null),
          NO_UNIT,
          plan.effectiveFrom,
        );
    if (inForce?.effectiveTo === null && dailyDayStartOf(inForce) !== null)
      return inForce;
    return pendingDailyCalendar(published, plan, plan.effectiveFrom);
  }

  private async assertNotTooEarly(
    manager: EntityManager,
    plan: DailyCalendarPlan,
  ): Promise<void> {
    const latest = await latestApprovedPeriodDate(manager, {
      tenantId: plan.site.tenantId,
      unitIds: plan.unitIds,
      fromDate: plan.effectiveFrom,
    });
    if (!latest) return;
    const earliest = addDays(latest, 1);
    throw new UnprocessableEntityException({
      code: 'EFFECTIVE_DATE_TOO_EARLY',
      message: `a period with an approved revision starts on ${latest}; daily accounting can start on ${earliest} at the earliest`,
    });
  }
}
