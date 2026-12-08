import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { scopedQuery } from '../common/query/scoped-query';
import {
  CrewRotationInput,
  RotationPattern,
} from '../domain/calendar/crew-rotation';
import { isLocalDate } from '../domain/calendar/wall-clock';
import {
  conflict,
  invalid,
  invalidReference,
  notFound,
} from './calendar-errors';
import { UnitMaterialization } from './calendar-materializer.service';
import { assertSiteWideWriter } from './calendar-scope';
import {
  assertNoRotationOverlap,
  assertRotationShape,
  CrewRotationCommands,
  saveRotation,
} from './crew-rotation-commands';
import { lockPlantCalendars } from './day-start-guards';
import { CrewRotation } from './entities/crew-rotation.entity';
import { Crew } from './entities/crew.entity';
import { SitesService } from './sites.service';

export interface NewRotation {
  crewId: string;
  pattern: RotationPattern;
  effectiveFrom: string;
  effectiveTo?: string | null;
}

/**
 * Crews and their rotations (CAL02, plan 2.1). A rotation only assigns crews to shift instances: after
 * a new rotation the future instances of the crew's site are regenerated (bounds and exclusions stay
 * equal, so only `crew_id` changes); past instances keep their crew. A rotation that overlaps another of
 * the crew, or puts the crew on a shift another crew of the site works that date, is 409 (7.2b, T10).
 */
@Injectable()
export class CrewsService {
  constructor(
    @InjectRepository(Crew) private readonly crews: Repository<Crew>,
    @InjectRepository(CrewRotation)
    private readonly rotations: Repository<CrewRotation>,
    private readonly sites: SitesService,
    private readonly commands: CrewRotationCommands,
  ) {}

  async createCrew(
    context: RequestContext,
    input: { siteId?: string; name: string },
  ): Promise<Crew> {
    const tenantId = requireTenantId(context);
    assertSiteWideWriter(context, tenantId);
    const site = await this.sites.resolve(tenantId, input.siteId);
    const name = input.name.trim();
    if (await this.crews.exists({ where: { siteId: site.id, name } })) {
      throw conflict(
        'CREW_EXISTS',
        `the site already has a crew named ${name}`,
      );
    }
    return this.crews.save(
      this.crews.create({
        tenantId,
        siteId: site.id,
        name,
        createdBy: context.userId,
        updatedBy: context.userId,
      }),
    );
  }

  async getCrew(context: RequestContext, id: string): Promise<Crew> {
    const crew = await scopedQuery(this.crews, 'c', { context })
      .andWhere('c.id = :id', { id })
      .getOne();
    if (!crew) throw notFound('Crew');
    return crew;
  }

  async createRotation(
    context: RequestContext,
    input: NewRotation,
  ): Promise<{
    rotation: CrewRotation;
    materialization: UnitMaterialization[];
  }> {
    const tenantId = requireTenantId(context);
    assertSiteWideWriter(context, tenantId);
    const crew = await this.crews.findOne({
      where: { id: input.crewId, tenantId },
    });
    if (!crew) throw invalidReference('crewId', 'crew');
    const candidate = assertRotation(input);
    const clock = await this.commands.plantClock(tenantId);
    const site = await this.sites.resolve(tenantId, crew.siteId);
    const rotation = await this.rotations.manager.transaction(
      async (manager) => {
        await lockPlantCalendars(manager, tenantId);
        await assertNoRotationOverlap(manager, {
          tenantId,
          siteId: site.id,
          rotation: candidate,
        });
        return saveRotation(
          manager,
          manager.create(CrewRotation, {
            tenantId,
            ...candidate,
            createdBy: context.userId,
            updatedBy: context.userId,
          }),
        );
      },
    );
    const materialization = await this.commands.regenerateAhead(
      site,
      clock,
      context.userId,
    );
    return { rotation, materialization };
  }
}

function assertRotation(input: NewRotation): CrewRotationInput {
  if (
    !isLocalDate(input.pattern.anchorDate) ||
    !isLocalDate(input.effectiveFrom)
  ) {
    throw invalid(
      'INVALID_ROTATION',
      'anchorDate and effectiveFrom must be YYYY-MM-DD',
    );
  }
  const to = input.effectiveTo ?? null;
  if (to !== null && !isLocalDate(to)) {
    throw invalid(
      'INVALID_EFFECTIVE_DATES',
      'effectiveTo must be a date after effectiveFrom',
    );
  }
  const candidate: CrewRotationInput = {
    crewId: input.crewId,
    pattern: input.pattern,
    effectiveFrom: input.effectiveFrom,
    effectiveTo: to,
  };
  assertRotationShape(candidate);
  return candidate;
}
