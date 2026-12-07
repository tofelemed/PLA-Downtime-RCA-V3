import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { CalendarMaterializerService } from '../../../src/calendar/calendar-materializer.service';
import { loadPlantClock } from '../../../src/calendar/plant-clock.service';
import { syncPlantZone } from '../../../src/calendar/plant-zone';
import { addDays } from '../../../src/domain/calendar/wall-clock';
import { DayStartVersion } from '../../../src/domain/time/day-start-resolution';
import { PlantClock } from '../../../src/domain/time/plant-clock';
import { ProductionEventModule } from '../../../src/production-event/production-event.module';
import { V2Module } from '../../../src/v2/v2.module';
import { IntegrationHarness } from '../harness';
import { EventWorld, seedEventWorld } from './seed-event-world';
import { bearer, createIntegrationApp, signToken } from './test-app';

/** D03 shape (3 × 8 h from 06:00) in a given zone. */
export function threeShiftCalendar(timezone: string): Record<string, unknown> {
  return {
    timezone,
    operationalDayStart: '06:00',
    shiftTemplates: [
      { name: 'A', startLocal: '06:00', endLocal: '14:00' },
      { name: 'B', startLocal: '14:00', endLocal: '22:00' },
      { name: 'C', startLocal: '22:00', endLocal: '06:00' },
    ],
  };
}

/** The day start every calendar of this world uses (`threeShiftCalendar`): names "today" before one is published. */
const WORLD_DAY_START: DayStartVersion = {
  calendarVersionId: 'world-06',
  version: 0,
  effectiveFrom: '2000-01-01',
  effectiveTo: null,
  dayStart: '06:00',
};

export interface ApiError {
  code: string;
  message: string;
}

/**
 * Shared world of the plan 2.1 integration specs: the T13 event world (tenants A and B, units A1–A3, B1)
 * on a fresh schema, the v2 app, and tokens for an A manager (TenantAdmin → manager_approver), a second A
 * manager who publishes what the first drafted (owner D24, page 52 Ask 52.3), an A analyst (no calendar write
 * role) and a B manager. Test data only.
 */
export class CalendarWorld {
  readonly harness = new IntegrationHarness();
  app!: INestApplication;
  world!: EventWorld;
  admin = '';
  /** a second calendar writer of tenant A: the drafter of a version never publishes it */
  publisher = '';
  analyst = '';
  adminB = '';

  /** false: the plants start without approved plant rules (set before `start`, Task 6.3a) */
  plantRules = true;

  async start(): Promise<void> {
    await this.harness.start();
    this.world = await seedEventWorld(this.harness.dataSource, {
      plantRules: this.plantRules,
    });
    this.app = await createIntegrationApp(this.harness, {
      modules: [ProductionEventModule, V2Module],
    });
    const token = (tenantId: string, role: string) =>
      signToken(this.app, { userId: randomUUID(), tenantId, role });
    this.admin = token(this.world.tenantA, 'TenantAdmin');
    this.publisher = token(this.world.tenantA, 'TenantAdmin');
    this.analyst = token(this.world.tenantA, 'Analyst');
    this.adminB = token(this.world.tenantB, 'TenantAdmin');
  }

  async stop(): Promise<void> {
    await this.app?.close();
    await this.harness.stop();
  }

  http() {
    return request(this.app.getHttpServer());
  }

  get(path: string, token = this.admin): request.Test {
    return this.http().get(`/api/v2/${path}`).set(bearer(token));
  }

  post(path: string, body: object, token = this.admin): request.Test {
    return this.http()
      .post(`/api/v2/${path}`)
      .set(bearer(token))
      .set('Idempotency-Key', randomUUID())
      .send(body);
  }

  patch(
    path: string,
    body: object,
    etag: string,
    token = this.admin,
  ): request.Test {
    return this.http()
      .patch(`/api/v2/${path}`)
      .set(bearer(token))
      .set('If-Match', etag)
      .send(body);
  }

  /**
   * Operational date "today" of tenant A on its plant clock (the plant zone, UTC in this world, unless a spec
   * sets another); before tenant A has a published site calendar, with the world's 06:00 day start.
   */
  async todayA(offsetDays = 0): Promise<string> {
    const clock = await loadPlantClock(
      this.harness.dataSource.manager,
      this.world.tenantA,
    );
    const named = clock.hasCalendar()
      ? clock
      : new PlantClock({ ...clock.settings, dayStarts: [WORLD_DAY_START] });
    return addDays(
      this.app.get(CalendarMaterializerService).today(named),
      offsetDays,
    );
  }

  /**
   * Sets a plant's time zone as `PATCH /v2/tenants/:id` does while nothing locks it (Task 1.4): the tenant,
   * then its sites and draft calendar versions (`syncPlantZone`). Specs call it before writing calendars in
   * that zone; a calendar in another zone is refused (422 TIMEZONE_NOT_PLANT_ZONE).
   */
  async setPlantZone(tenantId: string, timezone: string): Promise<void> {
    const manager = this.harness.dataSource.manager;
    await manager.query(`UPDATE tenants SET timezone = $2 WHERE id = $1`, [
      tenantId,
      timezone,
    ]);
    await syncPlantZone(manager, tenantId, timezone);
  }

  /** Drafts a calendar version as `token` and publishes it as another calendar writer; returns its id. */
  async publish(
    body: Record<string, unknown>,
    token = this.admin,
    publisher = token === this.publisher ? this.admin : this.publisher,
  ): Promise<string> {
    const created = await this.post('calendar-versions', body, token).expect(
      201,
    );
    const id = (created.body as { id: string }).id;
    await this.post(`calendar-versions/${id}/publish`, {}, publisher).expect(
      200,
    );
    return id;
  }

  rows<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    return this.harness.dataSource.query<T[]>(sql, params);
  }
}
