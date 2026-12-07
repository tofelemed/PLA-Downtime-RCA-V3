import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { appConfig } from '../../../../../config/app-config';
import { Signal } from '../../../../../signals/entities/signal.entity';
import { SampleStore } from '../../../../../signals/sample-store';
import {
  CanonicalEnvelope,
  EnvelopeSample,
} from '../../../../envelope/canonical-envelope';
import {
  NormalizationHandler,
  NormalizationHandlerRegistry,
  NormalizationInput,
  NormalizationResult,
} from '../../../../normalization/normalization-handler';
import { GatewayCodeResolver } from '../codes/gateway-code-resolver.service';
import { MeasurementMessage } from '../message-types/measurement';
import {
  gatewayMessageOf,
  isGatewayEnvelope,
  unknownUnit,
} from './gateway-message';
import { batchRowsOf, PointIssueTally } from './sample-rows';

/**
 * One row per listed point and issue: the unit and delivered unit of the newest batch, first and last receive
 * time, and a running sample count. A resolved row (its point was bound) re-opens when a later packet lists it.
 */
const UPSERT_POINT_ISSUES = `INSERT INTO "gateway_point_issues" AS p ("tenant_id", "row_version", "connection_id",
    "point", "unit_code", "issue", "delivered_uom", "first_seen", "last_seen", "samples")
  SELECT $1::uuid, 1, $2::uuid, i."point", $3::varchar, i."issue", i."uom", $4::timestamptz, $4::timestamptz, i."samples"
    FROM unnest($5::varchar[], $6::varchar[], $7::varchar[], $8::bigint[]) AS i("point", "issue", "uom", "samples")
  ON CONFLICT ("tenant_id", "connection_id", "point", "issue") DO UPDATE SET
    "unit_code" = CASE WHEN EXCLUDED."last_seen" >= p."last_seen" THEN EXCLUDED."unit_code" ELSE p."unit_code" END,
    "delivered_uom" = CASE WHEN EXCLUDED."last_seen" >= p."last_seen" THEN EXCLUDED."delivered_uom" ELSE p."delivered_uom" END,
    "first_seen" = LEAST(p."first_seen", EXCLUDED."first_seen"),
    "last_seen" = GREATEST(p."last_seen", EXCLUDED."last_seen"),
    "samples" = p."samples" + EXCLUDED."samples",
    "resolved_at" = CASE WHEN EXCLUDED."last_seen" > p."resolved_at" THEN NULL ELSE p."resolved_at" END,
    "row_version" = p."row_version" + 1, "updated_at" = now()`;

/**
 * Normaliser of `measurement` (06 §3.3): one batch of a unit's PI samples. The unit code must resolve after the
 * connection's alias (else `unknown_unit`, nothing stored); every point is bound to the signal version of its connection effective at the
 * sample's timestamp (one query for the batch); the bound samples are stored in one insert (a re-sent sample is
 * skipped, an edited value is a new row, 06 §4.3) and the unbound or mis-unit points are listed in
 * `gateway_point_issues`. The batch never fails for one sample.
 */
@Injectable()
export class MeasurementBatchHandler
  implements NormalizationHandler, OnModuleInit
{
  readonly name = 'gateway-measurement';

  constructor(
    private readonly registry: NormalizationHandlerRegistry,
    private readonly store: SampleStore,
    private readonly codes: GatewayCodeResolver,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  supports(envelope: CanonicalEnvelope): boolean {
    return isGatewayEnvelope(envelope, 'measurement');
  }

  async handle(input: NormalizationInput): Promise<NormalizationResult> {
    const { envelope, raw } = input;
    const { unitCode } = gatewayMessageOf<MeasurementMessage>(
      envelope,
      'measurement',
    );
    const scope = await this.codes.scopeOf(envelope);
    const unit = await this.codes.unit(scope, unitCode);
    if (unit.status === 'unknown') return unknownUnit(unitCode);
    const samples = envelope.values?.samples ?? [];
    const batch = batchRowsOf(
      samples,
      await this.signalsOf(envelope, samples),
      {
        receivedAt: new Date(envelope.receivedAt),
        staleDays: appConfig().MQTT_SAMPLE_STALE_DAYS,
        rawId: raw.id,
        rawReceivedAt: raw.receivedAt,
      },
    );
    const stored = await this.dataSource.transaction(async (manager) => {
      const inserted = await this.store.insertSamples(manager, batch.rows);
      await upsertPointIssues(manager, envelope, unitCode, batch.issues);
      return inserted;
    });
    return {
      status: 'applied',
      outcome: 'samples_stored',
      canonicalEventId: null,
      detail: {
        stored,
        unchanged: batch.rows.length - stored,
        unmapped: batch.unmapped,
        uomMismatch: batch.uomMismatch,
      },
    };
  }

  /** Every version of the batch's points on this connection whose effective interval meets the batch's times. */
  private signalsOf(
    envelope: CanonicalEnvelope,
    samples: readonly EnvelopeSample[],
  ): Promise<Signal[]> {
    if (samples.length === 0) return Promise.resolve([]);
    const times = samples.map((sample) => Date.parse(sample.observedAt));
    return this.dataSource
      .getRepository(Signal)
      .createQueryBuilder('s')
      .where('s.tenantId = :tenantId', { tenantId: envelope.tenantId })
      .andWhere('s.connectionId = :connectionId', {
        connectionId: envelope.connectionId,
      })
      .andWhere('s.sourceKey = ANY(:points)', {
        points: [...new Set(samples.map((sample) => sample.signalRef))],
      })
      .andWhere('s.effectiveFrom <= :last', {
        last: new Date(Math.max(...times)),
      })
      .andWhere('(s.effectiveTo IS NULL OR s.effectiveTo > :first)', {
        first: new Date(Math.min(...times)),
      })
      .getMany();
  }
}

/** The batch's listed points, in key order (no lock-order cycle between two batches of the same unit). */
async function upsertPointIssues(
  manager: EntityManager,
  envelope: CanonicalEnvelope,
  unitCode: string,
  issues: readonly PointIssueTally[],
): Promise<void> {
  if (issues.length === 0) return;
  const sorted = [...issues].sort(
    (a, b) => a.point.localeCompare(b.point) || a.issue.localeCompare(b.issue),
  );
  await manager.query(UPSERT_POINT_ISSUES, [
    envelope.tenantId,
    envelope.connectionId,
    unitCode,
    new Date(envelope.receivedAt),
    sorted.map((entry) => entry.point),
    sorted.map((entry) => entry.issue),
    sorted.map((entry) => entry.deliveredUom),
    sorted.map((entry) => entry.samples),
  ]);
}
