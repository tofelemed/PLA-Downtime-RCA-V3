import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import { appConfig } from '../config/app-config';
import { addDays, isLocalDate } from '../domain/calendar/wall-clock';
import { PlantClock } from '../domain/time/plant-clock';
import { requestRecalculation } from '../periods/period-recalc';
import { conflict, invalid } from './calendar-errors';
import {
  CalendarMaterializerService,
  UnitMaterialization,
} from './calendar-materializer.service';
import {
  assertGenerates,
  assertValid,
  CalendarVersionsService,
  dayStartInput,
} from './calendar-versions.service';
import { assertPublishDuties } from './calendar-publish-duties';
import { calendarRecalcRequest } from './calendar-recalc';
import { definitionOf } from './calendar-resolution';
import {
  assertDayStartConsistent,
  lockPlantCalendars,
} from './day-start-guards';
import { CalendarVersion } from './entities/calendar-version.entity';
import { Site } from './entities/site.entity';
import {
  asPlantClockUnprocessable,
  loadPlantClock,
  loadPlantZone,
} from './plant-clock.service';
import { SitesService } from './sites.service';

export interface PublishCommand {
  /** required to re-publish; recorded on the version and in the audit log */
  reason?: string;
  /** with a reason: regenerate from this operational date (past dates included) */
  regenerateFrom?: string;
}

export interface PublishResult {
  version: CalendarVersion;
  materialization: UnitMaterialization[];
}

/** One publication: the version as read, the command, and the site and units it governs. */
interface Publication {
  current: CalendarVersion;
  command: PublishCommand;
  site: Site;
  unitIds: string[];
}

/**
 * Publishing (plan 2.1 step 4): a draft becomes published (immutable) and the instances of the units it
 * governs are generated from `max(effectiveFrom, today − 366 d)` to `today + 90 d`. Future dates are
 * regenerated; past dates are only filled where missing. Re-publishing an already published version
 * needs a reason and may regenerate past dates from `regenerateFrom` (the global audit interceptor
 * logs the request; the reason is kept on the version); regenerated past dates recalculate the units'
 * periods in the same transaction (LA-03).
 */
@Injectable()
export class CalendarPublishService {
  private readonly logger = new Logger(CalendarPublishService.name);

  constructor(
    @InjectRepository(CalendarVersion)
    private readonly versions: Repository<CalendarVersion>,
    private readonly calendarVersions: CalendarVersionsService,
    private readonly sites: SitesService,
    private readonly materializer: CalendarMaterializerService,
  ) {}

  /**
   * A calendar writer's publication (`POST /calendar-versions/:id/publish`): the drafter of a draft is refused with
   * 403 `SEPARATION_OF_DUTIES` unless SuperAdmin (owner D24, page 52 Ask 52.3). Calendars drafted and published by
   * the system in one step (the loss accounting daily calendar) call `publish` directly.
   */
  async publishByWriter(
    context: RequestContext,
    id: string,
    command: PublishCommand,
  ): Promise<PublishResult> {
    const current = await this.calendarVersions.getWritable(context, id);
    assertPublishDuties({ version: current, actor: context });
    return this.publish(context, id, command);
  }

  /** In `manager`'s transaction when one is given (the caller commits or rolls back), else its own. */
  async publish(
    context: RequestContext,
    id: string,
    command: PublishCommand,
    manager?: EntityManager,
  ): Promise<PublishResult> {
    const current = await this.calendarVersions.getWritable(context, id);
    assertCommand(current, command);
    assertPublishable(
      current,
      await asPlantClockUnprocessable(() =>
        loadPlantZone(this.versions.manager, current.tenantId),
      ),
    );
    const site = await this.sites.resolve(current.tenantId, current.siteId);
    // a retired unit gets no new shift instances, from its own calendar either (7.1 F08, P7 review M2)
    const unitIds = current.unitId
      ? await this.sites.unretiredUnitIds(current.tenantId, [current.unitId])
      : await this.sites.unitIdsOf(site);
    const run = <T>(work: (m: EntityManager) => Promise<T>): Promise<T> =>
      manager ? work(manager) : this.versions.manager.transaction(work);
    const publication = { current, command, site, unitIds };
    const result = await run((tx) => this.publishIn(tx, context, publication));
    this.logger.log(
      `Calendar version ${current.id} (v${current.version}) published; ` +
        `${result.materialization.reduce((n, m) => n + m.insertedInstances, 0)} instance(s) written`,
    );
    return result;
  }

  /**
   * Checks a draft against the plant (its zone, Task 1.4; its day start, Task 1.5), marks the version
   * published, then generates its instances around "today" of the plant clock and requests the recalculation.
   */
  private async publishIn(
    tx: EntityManager,
    context: RequestContext,
    job: Publication,
  ): Promise<PublishResult> {
    const { command, site, unitIds } = job;
    const locked = await lockForPublish(tx, job.current);
    assertCommand(locked, command);
    const plantZone = await asPlantClockUnprocessable(() =>
      loadPlantZone(tx, locked.tenantId),
    );
    assertPublishable(locked, plantZone);
    if (locked.state === 'draft') await assertDraftFitsPlant(tx, locked);
    const version = await this.markPublished(tx, context, locked, command);
    const clock = await plantClockOf(tx, version.tenantId);
    const window = await asPlantClockUnprocessable(() =>
      this.window(clock, version, command),
    );
    const materialization =
      window && unitIds.length > 0
        ? await this.materializer.materialize(
            { site, unitIds, ...window, actorId: context.userId },
            tx,
          )
        : [];
    const recalc = calendarRecalcRequest({
      tenantId: version.tenantId,
      unitIds,
      regenerateFrom: command.regenerateFrom,
      actorId: context.userId,
      shortenedDates: materialization.flatMap((m) => m.shortenedDates),
    });
    if (recalc) await requestRecalculation(tx, recalc);
    return { version, materialization };
  }

  private async markPublished(
    manager: EntityManager,
    context: RequestContext,
    locked: CalendarVersion,
    command: PublishCommand,
  ): Promise<CalendarVersion> {
    if (locked.state === 'draft') {
      locked.state = 'published';
      locked.publishedAt = new Date();
      locked.publishedBy = context.userId;
    } else {
      locked.republishReason = command.reason?.trim() ?? null;
    }
    locked.updatedBy = context.userId;
    return manager.save(locked);
  }

  /** Dates to materialize and the first date that may be regenerated. */
  private window(
    clock: PlantClock,
    version: CalendarVersion,
    command: PublishCommand,
  ): { from: string; to: string; replaceFrom: string } | null {
    const today = this.materializer.today(clock);
    // CALENDAR_BACKFILL_DAYS back at most; instances kept CALENDAR_HORIZON_DAYS ahead (plan 2.1 step 4)
    const { CALENDAR_BACKFILL_DAYS, CALENDAR_HORIZON_DAYS } = appConfig();
    const earliest = addDays(today, -CALENDAR_BACKFILL_DAYS);
    const from = maxDate(version.effectiveFrom, earliest);
    const horizon = addDays(today, CALENDAR_HORIZON_DAYS);
    // a unit version that ends hands its unit back to the site calendar from its end on (7.2a, T09)
    const to =
      version.effectiveTo && !version.unitId
        ? minDate(addDays(version.effectiveTo, -1), horizon)
        : horizon;
    const replaceFrom = command.regenerateFrom ?? addDays(today, 1);
    if (command.regenerateFrom && (replaceFrom < from || replaceFrom > to)) {
      throw invalid(
        'INVALID_REGENERATE_FROM',
        `regenerateFrom must be within ${from} … ${to}`,
      );
    }
    return to < from ? null : { from, to, replaceFrom };
  }
}

const plantClockOf = (manager: EntityManager, tenantId: string) =>
  asPlantClockUnprocessable(() => loadPlantClock(manager, tenantId));

/**
 * The plant lock first, then the version row (the order of create, update and the day-grain approval): the
 * checks and the publication then see the row as it is under both locks, never the copy read before them.
 */
async function lockForPublish(
  manager: EntityManager,
  current: CalendarVersion,
): Promise<CalendarVersion> {
  await lockPlantCalendars(manager, current.tenantId);
  return manager.findOneOrFail(CalendarVersion, {
    where: { id: current.id, tenantId: current.tenantId },
    lock: { mode: 'pessimistic_write' },
  });
}

/**
 * A draft meets the write rules (A04: a re-publication of a stored version only has to generate). Stored
 * versions keep generating whatever rule came later (T06, seconds-less exclusions).
 */
function assertPublishable(current: CalendarVersion, plantZone: string): void {
  const content = {
    ...definitionOf(current, plantZone),
    effectiveFrom: current.effectiveFrom,
    effectiveTo: current.effectiveTo,
  };
  if (current.state === 'draft') assertValid(content);
  else assertGenerates(content);
}

/**
 * A draft is published only with the plant's production day (Task 1.5, the guards of `assertDayStartConsistent`).
 * It is always in the plant zone (Task 1.4; a version stores none since P8 8.2c). A unit override or another site's calendar needs the plant's
 * published site calendar first: without it the guards answer 422 NO_PUBLISHED_CALENDAR, so no plant runs
 * on overrides alone (the plant clock, the hourly top-up and crew regeneration all need that calendar).
 * The plant's first site calendar names its own day: the clock is read again after it is marked published.
 */
async function assertDraftFitsPlant(
  manager: EntityManager,
  current: CalendarVersion,
): Promise<void> {
  const clock = await plantClockOf(manager, current.tenantId);
  const content = {
    ...definitionOf(current, clock.timeZone),
    effectiveFrom: current.effectiveFrom,
    effectiveTo: current.effectiveTo,
  };
  await assertDayStartConsistent(manager, dayStartInput(content, current));
}

function assertCommand(
  current: CalendarVersion,
  command: PublishCommand,
): void {
  const reason = command.reason?.trim();
  if (current.state === 'published' && !reason) {
    throw conflict(
      'ALREADY_PUBLISHED',
      'the version is published; re-publishing needs a reason',
    );
  }
  if (command.regenerateFrom && !reason) {
    throw invalid(
      'REASON_REQUIRED',
      'regenerating past instances needs a reason',
    );
  }
  if (command.regenerateFrom && !isLocalDate(command.regenerateFrom)) {
    throw invalid(
      'INVALID_REGENERATE_FROM',
      'regenerateFrom must be YYYY-MM-DD',
    );
  }
}

function maxDate(a: string, b: string): string {
  return a > b ? a : b;
}

function minDate(a: string, b: string): string {
  return a < b ? a : b;
}
