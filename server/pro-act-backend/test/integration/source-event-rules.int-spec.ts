import { Type } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { MqttAdapterModule } from '../../src/intake/adapters/mqtt/mqtt-adapter.module';
import { EventIngestService } from '../../src/intake/events/event-ingest.service';
import { SourceEventContext } from '../../src/intake/events/source-event';
import { EventFacts } from '../../src/production-event/revisions/event-facts';
import { DerivedStopEngineService } from '../../src/stop-events/derived-stop-engine.service';
import { A, SignalSpec } from './support/actuals-world';
import { AccountingWorld, plus } from './support/accounting-world';

const MINUTE = 60_000;

interface ClassifiedRow {
  id: string;
  schedule_class: string;
  oee_component: string;
  classification_basis: Record<string, { source: string; ruleId: string }>;
  user_overrides: Record<string, number> | null;
}

class SourceRulesWorld extends AccountingWorld {
  protected extraModules(): Array<Type<unknown>> {
    return [MqttAdapterModule];
  }
}

/**
 * Plan 3.8 on source events: the tenant's active `coding_default` rules fill the axes a source event (the
 * source-neutral ingest path every connector uses) and a state-engine stop leave open, with the `declarative_rule` basis; values the source, the
 * engine or the reason code state are never overwritten, and a source revision keeps the rule defaults.
 */
describe('coding_default rules on MQTT and state-engine events (plan 3.8)', () => {
  const env = new SourceRulesWorld();
  const ruleId = randomUUID();
  let reasonId = '';

  const classified = async (where: string, param: string) =>
    (
      await env.rows<ClassifiedRow>(
        `SELECT "id", "schedule_class", "oee_component", "classification_basis", "user_overrides"
           FROM "production_events" WHERE ${where} = $1`,
        [param],
      )
    )[0];
  const context = (): SourceEventContext => ({
    tenantId: env.world.tenantA,
    sourceSystem: 'MQTT',
    connectionId: null,
  });
  /** A source event as a connector hands it to the source-neutral ingest path: no axis stated. */
  const sourceEvent = (
    fromMin: number,
    toMin: number,
    extra: Record<string, unknown> = {},
  ): Record<string, unknown> => ({
    tenantId: env.world.tenantA,
    eventId: `mqtt-${randomUUID()}`,
    eventType: 'ProductionLoss',
    source: 'MQTT',
    unitId: env.world.unitA2,
    startTime: plus(A, fromMin * MINUTE),
    endTime: plus(A, toMin * MINUTE),
    description: 'Event from MQTT',
    ...extra,
  });
  const store = (dto: Record<string, unknown>, facts: EventFacts = {}) =>
    env.app.get(EventIngestService).storeEvent(context(), dto, facts, {
      end: new Date(String(dto.endTime)),
      sourceRevision: null,
      identity: null,
    });

  beforeAll(async () => {
    await env.start();
    const definition = {
      when: {
        all: [{ field: 'sourceKind', op: 'in', value: ['source', 'derived'] }],
      },
      then: [
        { set: 'scheduleClass', value: 'external' },
        { set: 'oeeComponent', value: 'quality' },
      ],
    };
    await env.rows(
      `INSERT INTO "rules" ("id", "tenant_id", "row_version", "kind", "name", "priority", "state", "active_version")
       VALUES ($1, $2, 1, 'coding_default', 'Source events are external quality', 10, 'active', 1)`,
      [ruleId, env.world.tenantA],
    );
    await env.rows(
      `INSERT INTO "rule_versions" ("tenant_id", "row_version", "rule_id", "version", "definition", "origin",
                                    "approved_by", "effective_from")
       VALUES ($1, 1, $2, 1, $3, 'activation', $4, now())`,
      [env.world.tenantA, ruleId, JSON.stringify(definition), randomUUID()],
    );
    reasonId = randomUUID();
    await env.rows(
      `INSERT INTO "reason_codes" ("id", "code", "name", "tenant_id", "is_active", "default_schedule_class")
       VALUES ($1, 'PLN-RULES', 'Planned cleaning', $2, true, 'planned')`,
      [reasonId, env.world.tenantA],
    );
  });
  afterAll(() => env.stop());

  it('fills the open axes of a source event with the declarative_rule basis', async () => {
    const delivered = sourceEvent(-300, -270);
    const result = await store(delivered);
    expect(result.outcome).toBe('created');
    const event = await classified('"event_id"', String(delivered.eventId));
    expect(event).toMatchObject({
      schedule_class: 'external',
      oee_component: 'quality',
      classification_basis: {
        scheduleClass: { source: 'declarative_rule', ruleId },
        oeeComponent: { source: 'declarative_rule', ruleId },
      },
    });
    // a source revision keeps the rule defaults (they are not user overrides)
    const revised = await store({
      ...delivered,
      endTime: plus(A, -260 * MINUTE),
    });
    expect(revised.outcome).toBe('updated');
    const after = await classified('"id"', event.id);
    expect(after).toMatchObject({
      schedule_class: 'external',
      oee_component: 'quality',
      classification_basis: event.classification_basis,
    });
    expect(after.user_overrides ?? {}).toEqual({});
  });

  it('keeps the rule basis of untouched axes when a PATCH sets a new reason code (item 8 Q2)', async () => {
    const delivered = sourceEvent(-190, -180);
    await store(delivered);
    const event = await classified('"event_id"', String(delivered.eventId));
    const read = await env.get(`production-events/${event.id}`).expect(200);
    await env
      .patch(
        `production-events/${event.id}`,
        { reasonCodeId: reasonId },
        read.headers.etag,
      )
      .expect(200);
    const after = await classified('"id"', event.id);
    expect(after).toMatchObject({
      schedule_class: 'planned',
      oee_component: 'quality',
      classification_basis: {
        scheduleClass: { source: 'code_default' },
        oeeComponent: { source: 'declarative_rule', ruleId },
      },
    });
  });

  it('re-applies the rules when a source revision changes the event type, keeping a user override (item 8 Q1)', async () => {
    const delivered = sourceEvent(-160, -150, { eventType: 'IOW' });
    await store(delivered);
    const event = await classified('"event_id"', String(delivered.eventId));
    expect(event).toMatchObject({
      schedule_class: 'external',
      oee_component: 'quality',
    });
    const read = await env.get(`production-events/${event.id}`).expect(200);
    await env
      .patch(
        `production-events/${event.id}`,
        { oeeComponent: 'performance' },
        read.headers.etag,
      )
      .expect(200);
    // the source now delivers the event as a production loss: ProductionLoss re-derives the axes
    const revised = await store({ ...delivered, eventType: 'ProductionLoss' });
    expect(revised.outcome).toBe('updated');
    const [after] = await env.rows<ClassifiedRow & { event_type: string }>(
      `SELECT "event_type", "schedule_class", "oee_component", "classification_basis", "user_overrides"
         FROM "production_events" WHERE "id" = $1`,
      [event.id],
    );
    expect(after).toMatchObject({
      event_type: 'ProductionLoss',
      schedule_class: 'external',
      oee_component: 'performance',
      classification_basis: {
        scheduleClass: { source: 'declarative_rule', ruleId, ruleVersion: 1 },
      },
    });
    expect(after.user_overrides).toHaveProperty('oeeComponent');
  });

  it('never overwrites the schedule class the delivered reason code states', async () => {
    const delivered = sourceEvent(-240, -200, { reasonCodeId: reasonId });
    await store(delivered, { reason: 'Planned cleaning' });
    const event = await classified('"event_id"', String(delivered.eventId));
    expect(event).toMatchObject({
      schedule_class: 'planned',
      oee_component: 'quality',
      classification_basis: {
        scheduleClass: { source: 'code_default' },
        oeeComponent: { source: 'declarative_rule', ruleId },
      },
    });
  });

  it('fills the open OEE component of a derived stop and keeps the engine schedule class', async () => {
    const signalId = await env.signal({
      unitId: env.world.unitA1,
      semanticType: 'state',
      from: plus(A, -24 * 60 * MINUTE),
      to: null,
    } as unknown as SignalSpec);
    await env
      .post('unit-state-mappings', {
        unitId: env.world.unitA1,
        signalId,
        rules: [
          { match: '1', state: 'running' },
          { match: '0', state: 'internal_stop' },
        ],
        expectedIntervalSeconds: 60,
        effectiveFrom: plus(A, -60 * MINUTE),
      })
      .expect(201);
    const points = Array.from({ length: 125 }, (_, i): [number, string] => [
      i,
      i >= 60 && i < 90 ? '0' : '1',
    ]);
    await env.samples(signalId, A, points);
    const outcome = await env.app
      .get(DerivedStopEngineService)
      .processUnit(
        { tenantId: env.world.tenantA, unitId: env.world.unitA1 },
        new Date(Date.parse(A) + 125 * MINUTE),
      );
    expect(outcome.created).toBe(1);
    const [stop] = await env.rows<ClassifiedRow>(
      `SELECT "id", "schedule_class", "oee_component", "classification_basis"
         FROM "production_events" WHERE "unit_id" = $1 AND "source_kind" = 'derived'`,
      [env.world.unitA1],
    );
    expect(stop).toMatchObject({
      schedule_class: 'unplanned',
      oee_component: 'quality',
      classification_basis: {
        oeeComponent: { source: 'declarative_rule', ruleId },
      },
    });
    expect(stop.classification_basis.scheduleClass).toBeUndefined();
  });
});
