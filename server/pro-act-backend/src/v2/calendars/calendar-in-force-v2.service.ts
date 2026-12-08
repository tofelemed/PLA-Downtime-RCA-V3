import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import {
  inForceIds,
  ownCalendarUnitIds,
  supersededIds,
} from '../../calendar/calendar-in-force';
import { notFound } from '../../calendar/calendar-errors';
import { CalendarVersion } from '../../calendar/entities/calendar-version.entity';
import { Site } from '../../calendar/entities/site.entity';
import {
  asPlantClockUnprocessable,
  loadPlantClock,
  loadPlantZone,
} from '../../calendar/plant-clock.service';
import {
  RequestContext,
  requireTenantId,
} from '../../common/context/request-context';
import { scopedQuery } from '../../common/query/scoped-query';
import { CalendarPublishedWithV2Service } from './calendar-published-with-v2.service';
import {
  CalendarVersionV2View,
  OwnCalendarUnitsV2View,
  toCalendarVersionView,
} from './calendar-v2.view';

const FAMILY_COLUMNS = [
  'v.id',
  'v.siteId',
  'v.unitId',
  'v.state',
  'v.version',
  'v.effectiveFrom',
  'v.effectiveTo',
];

interface VersionMarks {
  inForce: Set<string>;
  superseded: Set<string>;
}

const NO_MARKS: VersionMarks = { inForce: new Set(), superseded: new Set() };

const unique = (values: ReadonlyArray<string | null>): string[] => [
  ...new Set(values.filter((value): value is string => Boolean(value))),
];

/**
 * Which calendar version governs today (pages 43–63 X-4, page 52 Asks 52.1 and 52.2): the in-force mark on version
 * views and the units of a site on their own calendar. The rule is the server's (`calendar-in-force.ts`), read
 * on the plant's production day today (the plant clock, Task 1.4: one production day per plant); nothing is
 * stored.
 */
@Injectable()
export class CalendarInForceV2Service {
  constructor(
    @InjectRepository(CalendarVersion)
    private readonly versions: Repository<CalendarVersion>,
    @InjectRepository(Site) private readonly sites: Repository<Site>,
    private readonly publishedWith: CalendarPublishedWithV2Service,
  ) {}

  /**
   * The views of stored versions, each in the plant zone (a plant without one is 422 PLANT_TIMEZONE_MISSING), with its
   * in-force and superseded marks and, for a daily calendar, the policy that published it.
   */
  async views(
    context: RequestContext,
    rows: readonly CalendarVersion[],
  ): Promise<CalendarVersionV2View[]> {
    if (rows.length === 0) return [];
    const plantZone = await asPlantClockUnprocessable(() =>
      loadPlantZone(this.versions.manager, requireTenantId(context)),
    );
    const marks = await this.marksOf(context, rows);
    const policies = await this.publishedWith.policyVersions(context, rows);
    return rows.map((row) =>
      toCalendarVersionView(row, {
        plantZone,
        inForce: marks.inForce.has(row.id),
        superseded: marks.superseded.has(row.id),
        publishedWithPolicyVersion: policies.get(row.id) ?? null,
      }),
    );
  }

  async view(
    context: RequestContext,
    row: CalendarVersion,
  ): Promise<CalendarVersionV2View> {
    const [shown] = await this.views(context, [row]);
    return shown;
  }

  /**
   * The units of a site whose own published calendar covers the plant's production day today; 404 for foreign
   * sites. Before the plant has a published site calendar no production day can be named: `asOfDate` is null
   * and no unit is on its own calendar (as `todayBySite`: nothing in force), never a refusal.
   */
  async ownCalendarUnits(
    context: RequestContext,
    siteId: string,
  ): Promise<OwnCalendarUnitsV2View> {
    const site = await scopedQuery(this.sites, 's', { context })
      .andWhere('s.id = :siteId', { siteId })
      .getOne();
    if (!site) throw notFound('Site');
    const clock = await this.plantClock(site.tenantId);
    if (!clock.hasCalendar()) return { siteId, asOfDate: null, unitIds: [] };
    const asOfDate = clock.operationalDateAt(new Date());
    const own = await scopedQuery(this.versions, 'v', {
      context,
      unitProperty: 'unitId',
    })
      .select(FAMILY_COLUMNS)
      .andWhere('v.siteId = :siteId', { siteId })
      .andWhere('v.unitId IS NOT NULL')
      .andWhere("v.state = 'published'")
      // started versions, ended ones included: a newer ended version hands its unit back to the site (7.2a)
      .andWhere('v.effectiveFrom <= :day', { day: asOfDate })
      .getMany();
    return { siteId, asOfDate, unitIds: ownCalendarUnitIds(own, asOfDate) };
  }

  /** Published versions of the calendars the rows belong to, then the in-force and superseded rules per calendar. */
  private async marksOf(
    context: RequestContext,
    rows: readonly CalendarVersion[],
  ): Promise<VersionMarks> {
    const published = rows.filter((row) => row.state === 'published');
    if (published.length === 0) return NO_MARKS;
    const unitIds = unique(published.map((row) => row.unitId));
    const siteIds = unique(
      published.filter((row) => !row.unitId).map((row) => row.siteId),
    );
    const family = await scopedQuery(this.versions, 'v', { context })
      .select(FAMILY_COLUMNS)
      .andWhere("v.state = 'published'")
      .andWhere(
        new Brackets((where) => {
          if (unitIds.length > 0)
            where.orWhere('v.unitId IN (:...unitIds)', { unitIds });
          if (siteIds.length > 0)
            where.orWhere('(v.unitId IS NULL AND v.siteId IN (:...siteIds))', {
              siteIds,
            });
        }),
      )
      .getMany();
    const todayOf = await this.todayBySite(
      context,
      unique(family.map((v) => v.siteId)),
    );
    return {
      inForce: inForceIds(family, todayOf),
      superseded: supersededIds(family),
    };
  }

  /** The plant's production day today for every site; '' (nothing in force) before it has a site calendar. */
  private async todayBySite(
    context: RequestContext,
    siteIds: string[],
  ): Promise<(siteId: string) => string> {
    if (siteIds.length === 0) return () => '';
    const clock = await this.plantClock(requireTenantId(context));
    const today = clock.hasCalendar()
      ? clock.operationalDateAt(new Date())
      : '';
    return () => today;
  }

  /** The plant clock; a plant without a zone is 422 PLANT_TIMEZONE_MISSING (A17b). */
  private plantClock(tenantId: string) {
    return asPlantClockUnprocessable(() =>
      loadPlantClock(this.versions.manager, tenantId),
    );
  }
}
