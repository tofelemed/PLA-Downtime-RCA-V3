import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import { appConfig } from '../config/app-config';
import {
  addDays,
  isLocalDate,
  normalizeTime,
} from '../domain/calendar/wall-clock';
import { PlantClock } from '../domain/time/plant-clock';
import { requestRecalculation } from '../periods/period-recalc';
import { conflict, invalid } from './calendar-errors';
import {
  CalendarMaterializerService,
  UnitMaterialization,
} from './calendar-materializer.service';
import {
  assertValid,
  CalendarVersionsService,
} from './calendar-versions.service';
import { assertPublishDuties } from './calendar-publish-duties';
import { calendarRecalcRequest } from './calendar-recalc';
import { definitionOf } from './calendar-resolution';
import { CalendarVersion } from './entities/calendar-version.entity';
import { Site } from './entities/site.entity';
import {
  asPlantClockUnprocessable,
  loadPlantClock,
} from './plant-clock.service';
import { assertPlantZone } from './plant-zone';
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
    assertValid({
      ...definitionOf(current),
      effectiveFrom: current.effectiveFrom,
      effectiveTo: current.effectiveTo,
    });
    const site = await this.sites.resolve(current.tenantId, current.siteId);
    const unitIds = current.unitId
      ? [current.unitId]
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
   * Marks the version published, then generates its instances around "today" of the publication clock and
   * requests the recalculation. A draft stored in another zone than the plant's is refused (Task 1.4).
   */
  private async publishIn(
    tx: EntityManager,
    context: RequestContext,
    job: Publication,
  ): Promise<PublishResult> {
    const { current, command, site, unitIds } = job;
    const version = await this.markPublished(tx, context, current, command);
    const clock = await publicationClock(tx, version);
    if (current.state === 'draft') {
      assertPlantZone(clock.timeZone, current.timezone, 'timezone');
    }
    const window = this.window(clock, version, command);
    const materialization = window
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
    });
    if (recalc) await requestRecalculation(tx, recalc);
    return { version, materialization };
  }

  private async markPublished(
    manager: EntityManager,
    context: RequestContext,
    current: CalendarVersion,
    command: PublishCommand,
  ): Promise<CalendarVersion> {
    const locked = await manager.findOneOrFail(CalendarVersion, {
      where: { id: current.id },
      lock: { mode: 'pessimistic_write' },
    });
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
    const to = version.effectiveTo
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

/**
 * The clock that names "today" for a publication (Task 1.4): the plant clock, read after the version is marked
 * published, so a first site calendar names its own day. Before the plant has a site calendar (a first unit
 * override, or a version of another site), the published version's own day start in the plant zone: the only
 * day start that exists, never an assumed one.
 */
async function publicationClock(
  manager: EntityManager,
  version: CalendarVersion,
): Promise<PlantClock> {
  const clock = await asPlantClockUnprocessable(() =>
    loadPlantClock(manager, version.tenantId),
  );
  if (clock.hasCalendar()) return clock;
  const own = {
    calendarVersionId: version.id,
    version: version.version,
    effectiveFrom: version.effectiveFrom,
    effectiveTo: version.effectiveTo,
    dayStart: normalizeTime(version.operationalDayStart),
  };
  return new PlantClock({ ...clock.settings, dayStarts: [own] });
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
