import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { assertRevision } from '../common/concurrency/revision';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { scopedQuery } from '../common/query/scoped-query';
import { appConfig } from '../config/app-config';
import {
  CrewRotationInput,
  RotationPattern,
} from '../domain/calendar/crew-rotation';
import {
  RotationClash,
  rotationClashes,
  rotationDatesOverlap,
  rotationOnlyShortened,
  rotationStarted,
} from '../domain/calendar/rotation-conflicts';
import { addDays, wallOfDate } from '../domain/calendar/wall-clock';
import { PlantClock } from '../domain/time/plant-clock';
import {
  conflict,
  invalid,
  isExclusionViolation,
  notFound,
} from './calendar-errors';
import {
  CalendarMaterializerService,
  UnitMaterialization,
} from './calendar-materializer.service';
import { assertSiteWideWriter } from './calendar-scope';
import { lockPlantCalendars } from './day-start-guards';
import { CrewRotation } from './entities/crew-rotation.entity';
import { Crew } from './entities/crew.entity';
import { Site } from './entities/site.entity';
import {
  asPlantClockUnprocessable,
  loadPlantClock,
} from './plant-clock.service';
import { SitesService } from './sites.service';

export interface RotationChange {
  effectiveTo?: string | null;
  pattern?: RotationPattern;
  effectiveFrom?: string;
}

/** A clash with another crew of the site (409 `CREW_ROTATION_OVERLAP`, `details.clashes`). */
export interface CrewRotationClash extends RotationClash {
  crewId: string;
  crewName: string;
}

interface SiteRotation extends CrewRotationInput {
  crewName: string;
}

const MAX_REPORTED = 5;

/**
 * 409 `CREW_ROTATION_OVERLAP` unless `rotation` fits the other rotations of its site (D-P7-2, T10): no other
 * rotation of the same crew on its dates (the exclusion constraint says the same), and no other crew of the
 * site on the same shift on the same date (`rotationClashes`, the first 5 in `details.clashes`).
 */
export async function assertNoRotationOverlap(
  manager: EntityManager,
  input: {
    tenantId: string;
    siteId: string;
    rotation: CrewRotationInput;
    exceptId?: string;
  },
): Promise<void> {
  const others = await siteRotations(manager, input);
  const own = others.find(
    (o) =>
      o.crewId === input.rotation.crewId &&
      rotationDatesOverlap(o, input.rotation),
  );
  if (own) {
    throw overlapRefusal(
      `the crew already has a rotation from ${own.effectiveFrom} on these dates`,
      [],
    );
  }
  const clashes = crewClashes(others, input.rotation);
  if (clashes.length > 0) {
    const first = clashes[0];
    throw overlapRefusal(
      `${first.crewName} already works the ${first.shiftName} shift on ${first.localDate}`,
      clashes,
    );
  }
}

/** The rotation row locked for the write; one another request deleted meanwhile is 404 NOT_FOUND, not a 500. */
export async function lockedRotation(
  manager: Pick<EntityManager, 'findOne'>,
  id: string,
): Promise<CrewRotation> {
  const row = await manager.findOne(CrewRotation, {
    where: { id },
    lock: { mode: 'pessimistic_write' },
  });
  if (!row) throw notFound('Crew rotation');
  return row;
}

/**
 * Changing and deleting crew rotations (7.2b, T10, D-P7-2). The end date may move at any time to the next
 * operational date or later; pattern and start change, and a rotation is deleted, only before it starts.
 * Every write regenerates the site's future instances from tomorrow, as a new rotation does.
 */
@Injectable()
export class CrewRotationCommands {
  constructor(
    @InjectRepository(CrewRotation)
    private readonly rotations: Repository<CrewRotation>,
    private readonly sites: SitesService,
    private readonly materializer: CalendarMaterializerService,
  ) {}

  async changeRotation(
    context: RequestContext,
    target: { id: string; expectedRevision: number },
    patch: RotationChange,
  ): Promise<{
    rotation: CrewRotation;
    materialization: UnitMaterialization[];
  }> {
    const { stored, site, clock } = await this.writable(context, target.id);
    const today = this.todayOf(clock);
    const rotation = await this.rotations.manager.transaction(
      async (manager) => {
        await lockPlantCalendars(manager, stored.tenantId);
        const locked = await this.locked(manager, stored.id);
        assertRevision(locked.rowVersion, target.expectedRevision);
        const next = changed(locked, patch, today);
        // an earlier end adds no clash: never refused for clashes the rotation already had (rotations stored before 7.2b)
        if (!rotationOnlyShortened(locked, next)) {
          await assertNoRotationOverlap(manager, {
            tenantId: locked.tenantId,
            siteId: site.id,
            rotation: next,
            exceptId: locked.id,
          });
        }
        Object.assign(locked, next, { updatedBy: context.userId });
        return saveRotation(manager, locked);
      },
    );
    const materialization = await this.regenerateAhead(
      site,
      clock,
      context.userId,
    );
    return { rotation, materialization };
  }

  async deleteRotation(context: RequestContext, id: string): Promise<void> {
    const { stored, site, clock } = await this.writable(context, id);
    const today = this.todayOf(clock);
    await this.rotations.manager.transaction(async (manager) => {
      await lockPlantCalendars(manager, stored.tenantId);
      const locked = await this.locked(manager, stored.id);
      if (rotationStarted(locked.effectiveFrom, today)) throw startedRefusal();
      await manager.delete(CrewRotation, { id: locked.id });
    });
    await this.regenerateAhead(site, clock, context.userId);
  }

  /** The plant's operational date today; null before the plant has a site calendar (no production day). */
  todayOf(clock: PlantClock): string | null {
    return clock.hasCalendar() ? this.materializer.today(clock) : null;
  }

  async plantClock(tenantId: string): Promise<PlantClock> {
    return asPlantClockUnprocessable(() =>
      loadPlantClock(this.rotations.manager, tenantId),
    );
  }

  /**
   * Regenerates the site's instances from tomorrow on the plant clock, so the rotations name their crews.
   * Before the plant has a site calendar no production day can be named: nothing is regenerated, and the
   * next publication assigns the crews (Task 1.4).
   */
  async regenerateAhead(
    site: Site,
    clock: PlantClock,
    actorId: string | null,
  ): Promise<UnitMaterialization[]> {
    if (!clock.hasCalendar()) return [];
    const tomorrow = addDays(this.materializer.today(clock), 1);
    return this.materializer.materialize({
      site,
      unitIds: await this.sites.unitIdsOf(site),
      from: tomorrow,
      to: addDays(tomorrow, appConfig().CALENDAR_HORIZON_DAYS - 1),
      replaceFrom: tomorrow,
      actorId,
    });
  }

  private async writable(
    context: RequestContext,
    id: string,
  ): Promise<{ stored: CrewRotation; site: Site; clock: PlantClock }> {
    const tenantId = requireTenantId(context);
    assertSiteWideWriter(context, tenantId);
    const stored = await scopedQuery(this.rotations, 'r', { context })
      .innerJoinAndSelect('r.crew', 'c')
      .andWhere('r.id = :id', { id })
      .getOne();
    if (!stored?.crew) throw notFound('Crew rotation');
    const site = await this.sites.resolve(tenantId, stored.crew.siteId);
    return { stored, site, clock: await this.plantClock(tenantId) };
  }

  private locked(manager: EntityManager, id: string): Promise<CrewRotation> {
    return lockedRotation(manager, id);
  }
}

/** Saves a rotation; the exclusion constraint losing a race is the same 409 as the check. */
export async function saveRotation(
  manager: EntityManager,
  rotation: CrewRotation,
): Promise<CrewRotation> {
  try {
    return await manager.save(rotation);
  } catch (error: unknown) {
    if (!isExclusionViolation(error)) throw error;
    throw overlapRefusal('the crew already has a rotation on these dates', []);
  }
}

/** The rotation after `patch`, or 409 / 422 when the patch is not allowed (D-P7-2). */
function changed(
  stored: CrewRotation,
  patch: RotationChange,
  today: string | null,
): CrewRotationInput {
  const next: CrewRotationInput = {
    crewId: stored.crewId,
    pattern: patch.pattern ?? stored.pattern,
    effectiveFrom: patch.effectiveFrom ?? stored.effectiveFrom,
    effectiveTo:
      patch.effectiveTo === undefined ? stored.effectiveTo : patch.effectiveTo,
  };
  const startChanged =
    next.effectiveFrom !== stored.effectiveFrom ||
    !samePattern(next.pattern, stored.pattern);
  if (startChanged && rotationStarted(stored.effectiveFrom, today)) {
    throw startedRefusal();
  }
  const tomorrow = today === null ? null : addDays(today, 1);
  if (startChanged)
    assertNotBefore('effectiveFrom', next.effectiveFrom, tomorrow);
  if (next.effectiveTo !== stored.effectiveTo && next.effectiveTo !== null) {
    assertNotBefore('effectiveTo', next.effectiveTo, tomorrow);
  }
  assertRotationShape(next);
  return next;
}

function samePattern(a: RotationPattern, b: RotationPattern): boolean {
  return (
    a.anchorDate === b.anchorDate &&
    a.cycle.length === b.cycle.length &&
    a.cycle.every((slot, i) => slot === b.cycle[i])
  );
}

/** 422 `INVALID_EFFECTIVE_DATES` when a changed date lies before the plant's next operational date. */
function assertNotBefore(
  field: string,
  date: string,
  tomorrow: string | null,
): void {
  if (tomorrow === null || wallOfDate(date) >= wallOfDate(tomorrow)) return;
  throw invalid(
    'INVALID_EFFECTIVE_DATES',
    `${field} must be on or after the next operational date ${tomorrow}`,
  );
}

/** The rules every rotation meets (dates, a cycle with at least one shift). */
export function assertRotationShape(input: CrewRotationInput): void {
  const { cycle } = input.pattern;
  const to = input.effectiveTo;
  if (to !== null && wallOfDate(to) <= wallOfDate(input.effectiveFrom)) {
    throw invalid(
      'INVALID_EFFECTIVE_DATES',
      'effectiveTo must be a date after effectiveFrom',
    );
  }
  if (cycle.length === 0 || cycle.every((slot) => slot === null)) {
    throw invalid('INVALID_ROTATION', 'the cycle needs at least one shift');
  }
}

async function siteRotations(
  manager: EntityManager,
  input: { tenantId: string; siteId: string; exceptId?: string },
): Promise<SiteRotation[]> {
  const qb = manager
    .createQueryBuilder(CrewRotation, 'r')
    .innerJoin(Crew, 'c', 'c.id = r.crewId')
    .select('r.crewId', 'crewId')
    .addSelect('r.pattern', 'pattern')
    // dates as text: the raw driver would turn a `date` into a JS Date
    .addSelect(`to_char(r.effective_from, 'YYYY-MM-DD')`, 'effectiveFrom')
    .addSelect(`to_char(r.effective_to, 'YYYY-MM-DD')`, 'effectiveTo')
    .addSelect('c.name', 'crewName')
    .where('r.tenantId = :tenantId AND c.siteId = :siteId', {
      tenantId: input.tenantId,
      siteId: input.siteId,
    });
  if (input.exceptId) {
    qb.andWhere('r.id <> :exceptId', { exceptId: input.exceptId });
  }
  return qb.getRawMany<SiteRotation>();
}

function crewClashes(
  others: readonly SiteRotation[],
  rotation: CrewRotationInput,
): CrewRotationClash[] {
  return others
    .filter((other) => other.crewId !== rotation.crewId)
    .flatMap((other) =>
      rotationClashes(other, rotation).map((clash) => ({
        ...clash,
        crewId: other.crewId,
        crewName: other.crewName,
      })),
    )
    .sort((x, y) => x.localDate.localeCompare(y.localDate))
    .slice(0, MAX_REPORTED);
}

function overlapRefusal(
  message: string,
  clashes: CrewRotationClash[],
): ConflictException {
  return new ConflictException({
    code: 'CREW_ROTATION_OVERLAP',
    message,
    details: { clashes },
  });
}

function startedRefusal(): ConflictException {
  return conflict(
    'ROTATION_STARTED',
    'the rotation has started: only its end date can change; end it instead',
  );
}
