import { Type } from '@nestjs/common';
import { plantTimeZoneOf } from '../../src/intake/adapters/mqtt/gateway/gateway-profile';
import { MqttAdapterModule } from '../../src/intake/adapters/mqtt/mqtt-adapter.module';
import { parseMqttConfig } from '../../src/intake/adapters/mqtt/mqtt-config';
import { decodeMqttMessage } from '../../src/intake/adapters/mqtt/profiles';
import { IntakeService } from '../../src/intake/intake.service';
import { NormalizationService } from '../../src/intake/normalization/normalization.service';
import {
  contractSample,
  gatewayPacket,
  HDPE_GATEWAY_PROFILE,
  TOPIC,
} from '../fixtures/mqtt/gateway';
import { A, HOUR } from './support/actuals-world';
import { plus } from './support/accounting-world';
import { ExportWorld } from './support/export-world';

const EVENT_ID = 'MRN-HDPE-M1-DT-20270301T0330Z';

/** The export world with the MQTT gateway adapter (P3) in the application. */
class GatewaySliceWorld extends ExportWorld {
  protected extraModules(): Array<Type<unknown>> {
    return [MqttAdapterModule];
  }

  /** A gateway connection of tenant A (contract 1.0 profile). */
  async gatewayConnection(): Promise<string> {
    const created = await this.post('connections', {
      sourceType: 'mqtt',
      displayName: 'M1 gateway',
      endpointConfig: {
        mqtt: { brokerUrl: 'mqtts://m1.test:8883' },
        payloadProfile: HDPE_GATEWAY_PROFILE,
      },
    }).expect(201);
    return (created.body as { id: string }).id;
  }

  /** One gateway packet decoded, accepted and normalised inline, as the subscriber does it. */
  async deliver(
    connectionId: string,
    payload: Record<string, unknown>,
    receivedAt: string,
  ): Promise<void> {
    const [row] = await this.rows<{ endpoint_config: Record<string, unknown> }>(
      `SELECT endpoint_config FROM integration_connections WHERE id = $1`,
      [connectionId],
    );
    const decoded = decodeMqttMessage(
      gatewayPacket(TOPIC.downtime, payload, receivedAt, {
        tenantId: this.world.tenantA,
        connectionId,
        configVersion: 1,
        plantTimeZone: await plantTimeZoneOf(
          this.harness.dataSource.manager,
          this.world.tenantA,
        ),
        config: parseMqttConfig(row.endpoint_config),
      }),
    );
    if (!decoded.ok) throw new Error(`decode failed: ${decoded.code}`);
    const binding = { tenantId: this.world.tenantA, connectionId };
    const accepted = await this.app
      .get(IntakeService)
      .accept(binding, decoded.envelope);
    if (accepted.ticket) {
      await this.app.get(NormalizationService).normalize(accepted.ticket);
    }
  }

  /** The code column of a unit, asset or reason code row. */
  async codeOf(table: string, id: string): Promise<string> {
    const [row] = await this.rows<{ code: string }>(
      `SELECT code FROM "${table}" WHERE id = $1`,
      [id],
    );
    return row.code;
  }
}

/**
 * Milestone M1 (plans/README.md, spec §20, C2): one gateway stop → canonical event → shift period → loss line →
 * approved revision → export, end to end on real Postgres with every piece persisted: the D03 calendar and shift
 * instances (2.1), an approved profile (2.2) and plan (2.3), the materialized period with its actuals (2.4), the
 * gateway message through the durable intake (1.5, P3) into a production event, the calculation run with its
 * candidate loss line caused by that event (2.5), reconciliation, submission and approval by a second person (2.8),
 * and the CSV export of the approved revision with its delivery (2.9). The PI frame path went in P8 8.1a.
 */
describe('M1 vertical slice: gateway stop → … → approved revision → export', () => {
  const env = new GatewaySliceWorld();

  beforeAll(() => env.start());
  afterAll(() => env.stop());

  it('carries one gateway stop through accounting and approval into an approved export', async () => {
    const { unitA1, assetA1, reasonR1 } = env.world;
    const connectionId = await env.gatewayConnection();
    await env.deliver(
      connectionId,
      {
        ...contractSample(5),
        event_id: EVENT_ID,
        event_revision: 1,
        published_at: plus(A, 2 * HOUR + 20_000),
        unit_code: await env.codeOf('units', unitA1),
        production_date: '2027-03-01',
        start_time: plus(A, HOUR),
        end_time: plus(A, 2 * HOUR),
        equipment_code: await env.codeOf('assets', assetA1),
        reason_code: await env.codeOf('reason_codes', reasonR1),
        description: 'feed pump trip',
      },
      plus(A, 2 * HOUR + 21_000),
    );
    const [event] = await env.rows<{
      id: string;
      unit_id: string;
      physical_type: string;
    }>(
      `SELECT id, unit_id, physical_type FROM production_events WHERE event_id = $1`,
      [`downtime:${EVENT_ID}`],
    );
    expect(event).toMatchObject({ unit_id: unitA1, physical_type: 'downtime' });

    await env.settle();
    const draft = await env.view(env.periodA1);
    const candidate = draft.candidates.find((c) => c.causeEventId === event.id);
    expect(candidate).toMatchObject({
      kind: 'availability',
      quantity: '125',
      state: 'proposed',
    });

    const reason = await env.reasonCode('FEED');
    await env
      .saveLines(draft, [
        { action: 'accept', autoKey: candidate?.autoKey },
        {
          action: 'manual',
          sliceId: draft.slices[0].sliceId,
          kind: 'performance',
          quantity: '25',
          missingEvent: true,
          // SME R11: a rate loss without an event cites its rate record
          evidenceType: 'rate_record',
          evidenceRef: 'rate log',
          reasonCodeId: reason,
          reason: 'slow feed',
        },
      ])
      .expect(200);
    await env.submit(await env.view(env.periodA1)).expect(200);
    await env.approve(await env.view(env.periodA1)).expect(200);
    const approved = await env.view(env.periodA1);
    expect(approved.revision.lifecycle).toBe('approved');
    expect(approved.slices[0]).toMatchObject({
      gap: '150',
      attributed: '150',
      residual: '0',
    });

    const jobId = await env.exportDay({ reportType: 'loss_lines' });
    expect(await env.runExports()).toBe(1);
    const file = await env.download(jobId);
    expect(file.status).toBe(200);
    expect(file.hash).toBe((await env.exportJob(jobId)).contentHash);
    const lossLine = ExportWorld.records(file.text).find(
      (r) => r.cause_event_id === event.id,
    );
    expect(lossLine).toMatchObject({
      period_id: env.periodA1,
      revision_id: approved.revision.id,
      calculation_run_id: approved.revision.currentRunId,
      line_source: 'candidate',
      state: 'accepted',
      quantity: '125',
      effective_quantity: '125',
      valuation_status: 'unvalued',
    });

    await env.relay();
    const receipts = await env
      .get(
        'deliveries/reconciliation?from=2020-01-01T00:00:00Z&to=2100-01-01T00:00:00Z',
      )
      .expect(200);
    expect(
      (receipts.body as { items: Array<{ revisionId: string; state: string }> })
        .items,
    ).toEqual([
      expect.objectContaining({
        revisionId: approved.revision.id,
        state: 'delivered',
      }),
    ]);
  });
});
