import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { TimeWindow } from '../domain/actuals/actuals.types';
import { SignalQuantity } from '../domain/actuals/signal-quantity';
import {
  PeriodOutputEvent,
  StoppedSpan,
} from '../domain/actuals/period/output-distribution';
import { ActualsSource } from '../domain/actuals/period/period-actuals.types';
import {
  DispositionClass,
  LotDispositionInput,
} from '../domain/actuals/period/quality-classes';
import { Dec } from '../domain/actuals/decimal';
import {
  OutputStreamRun,
  StreamedOutputEvent,
} from '../domain/actuals/period/output-attribution';
import {
  loadOutputStreamRuns,
  LOT_OUTPUT_EVENTS_SQL,
} from '../plant-model/stream-inputs.loader';
import { Signal } from '../signals/entities/signal.entity';
import { SampleStore } from '../signals/sample-store';
import { ActualsAdjustment } from './entities/actuals-adjustment.entity';
import { ProductionPeriod } from './entities/production-period.entity';
import { OUTPUT_EVENTS_SQL, toOutputEvent } from './output-event-rows';
import { StoredSignalSummary } from './period-signal-summaries';
import { loadSignalInputs } from './signal-inputs.loader';

export { sourceOf } from './signal-inputs.loader';

/** Stops of a unit (downtime that halts production, SME Q5) overlapping ($3, $4). */
const STOPS_SQL = `SELECT "start_time", "end_time" FROM "production_events"
 WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "physical_type" = 'downtime'
   AND "physical_state" IN ('open', 'closed') AND "impact_mode" NOT IN ('none', 'fractional')
   AND tstzrange("start_time", "end_time", '[)') && tstzrange($3, $4, '[)')
 ORDER BY "start_time", "id"`;

/**
 * SME E3: approved lot dispositions and recovery movements of a unit whose production interval overlaps
 * the period ($3, $4) — superseded, proposed and rejected rows are not evidence.
 */
export const LOT_DISPOSITIONS_SQL = `SELECT "id", "product_id", "production_start", "production_end", "disposition_class",
       "quantity"::text AS "quantity", "uom", "remeasured"
  FROM "lot_dispositions"
 WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "state" = 'approved'
   AND "production_start" < $4 AND "production_end" > $3
 ORDER BY "production_start", "id"`;

/** A lot disposition of the period's unit with the product it belongs to. */
export type PeriodLotDisposition = LotDispositionInput & { productId: string };

/** A counter or rate signal of the unit (latest version over the period) with its quantities. */
export interface SignalInput {
  signal: Signal;
  source: ActualsSource;
  /** samples read (latest revision per timestamp, boundary neighbours included); 0 from summaries */
  sampleCount: number;
  /** I08 5.13a-b: the engine result per quantified window (`windowKey`), folded page by page; empty from summaries */
  quantities: ReadonlyMap<string, SignalQuantity>;
  versions: number;
  /** more samples than `PERIOD_SAMPLE_MAX_TOTAL` (security bound): not quantified, `too_many_samples` */
  truncated?: boolean;
  /** 3.8b: a period read past the sample horizon reads the candidates a run stored per slice (samples `[]`) */
  summary?: StoredSignalSummary;
}

export interface PeriodInputs {
  /** SME E6: with the stream / lot each output names */
  events: StreamedOutputEvent[];
  /** SME E6: stream runs of the unit the outputs are attributed with; absent / empty = none */
  streamRuns?: OutputStreamRun[];
  /** stops of the unit under output events that cross the period boundary (LA-06: running-time split) */
  stops: StoppedSpan[];
  signals: SignalInput[];
  /** where the signals came from (absent = samples): `summaries` past the sample horizon (3.8b) */
  signalsFrom?: 'samples' | 'summaries';
  /** past the horizon, the unit has counter / rate signals but no summary was stored (P3 fix wave, I-1) */
  signalSummariesMissing?: boolean;
  adjustments: ActualsAdjustment[];
  /** SME E3: approved lot dispositions of the unit overlapping the period; absent = none */
  dispositions?: PeriodLotDisposition[];
}

/**
 * Everything the actuals of one period depend on (plan 2.4 step 2), loaded once per run: production
 * output events of the unit overlapping the period (not retracted or superseded; latest state per event),
 * counter and rate signals of the unit (MQTT or Kafka connections) with their latest sample
 * revisions in `[start − maxGap, end + maxGap]` and approved adjustments of the period (external report lines are
 * no longer an input: P8 8.1b, I17 moot).
 */
@Injectable()
export class ActualsInputsLoader {
  constructor(private readonly samples: SampleStore) {}

  /**
   * `lagSeconds`: the longest SME E7 boundary lag of the policy — signal samples are read that much later too;
   * `windowsFor`: the windows a signal of a source is quantified over (`quantifiedWindows`, I08 5.13a-b).
   */
  async load(
    manager: EntityManager,
    period: ProductionPeriod,
    of: {
      lagSeconds: number;
      now: Date;
      windowsFor: (source: ActualsSource) => readonly TimeWindow[];
    },
  ): Promise<PeriodInputs> {
    const [events, signals, adjustments, dispositions] = await Promise.all([
      this.events(manager, period),
      loadSignalInputs(manager, this.samples, { period, ...of }),
      manager.find(ActualsAdjustment, {
        where: { periodId: period.id, state: 'approved' },
        order: { decidedAt: 'ASC', id: 'ASC' },
      }),
      this.dispositions(manager, period),
    ]);
    const stops = await this.stopsUnder(manager, period, events);
    const streamed = await this.streamed(manager, period, events);
    return {
      events: streamed.events,
      streamRuns: streamed.runs,
      stops,
      signals: signals.signals,
      signalsFrom: signals.from,
      signalSummariesMissing: signals.summariesMissing,
      adjustments,
      dispositions,
    };
  }

  /**
   * SME E6: outputs measured after the period whose lot was made in it, and the stream runs that
   * attribute the outputs to products (none for a unit without streams).
   */
  private async streamed(
    manager: EntityManager,
    period: ProductionPeriod,
    inWindow: StreamedOutputEvent[],
  ): Promise<{ events: StreamedOutputEvent[]; runs: OutputStreamRun[] }> {
    const params = [
      period.tenantId,
      period.unitId,
      period.utcStart,
      period.utcEnd,
    ];
    const later: Array<Record<string, unknown>> = await manager.query(
      LOT_OUTPUT_EVENTS_SQL,
      params,
    );
    const events = [...inWindow, ...later.map(toOutputEvent)];
    const lots = [
      ...new Set(events.flatMap((e) => (e.lotCode ? [e.lotCode] : []))),
    ];
    const runs = await loadOutputStreamRuns(
      manager,
      {
        tenantId: period.tenantId,
        unitId: period.unitId,
        from: period.utcStart,
        to: period.utcEnd,
      },
      lots,
    );
    return { events, runs };
  }

  private async dispositions(
    manager: EntityManager,
    period: ProductionPeriod,
  ): Promise<PeriodLotDisposition[]> {
    const rows: Array<{
      id: string;
      product_id: string;
      production_start: Date;
      production_end: Date;
      disposition_class: DispositionClass;
      quantity: string;
      uom: string;
      remeasured: boolean;
    }> = await manager.query(LOT_DISPOSITIONS_SQL, [
      period.tenantId,
      period.unitId,
      period.utcStart,
      period.utcEnd,
    ]);
    return rows.map((row) => ({
      id: row.id,
      productId: row.product_id,
      start: new Date(row.production_start),
      end: new Date(row.production_end),
      dispositionClass: row.disposition_class,
      quantity: new Dec(row.quantity),
      uom: row.uom,
      remeasured: row.remeasured,
    }));
  }

  /** Stops of the unit overlapping the output events that cross the period boundary (none when none do). */
  private async stopsUnder(
    manager: EntityManager,
    period: ProductionPeriod,
    events: readonly PeriodOutputEvent[],
  ): Promise<StoppedSpan[]> {
    const spanning = events.filter(
      (e) =>
        e.end !== null && (e.start < period.utcStart || e.end > period.utcEnd),
    );
    if (spanning.length === 0) return [];
    const from = new Date(Math.min(...spanning.map((e) => e.start.getTime())));
    const to = new Date(
      Math.max(...spanning.map((e) => (e.end as Date).getTime())),
    );
    const rows: Array<{ start_time: Date; end_time: Date | null }> =
      await manager.query(STOPS_SQL, [
        period.tenantId,
        period.unitId,
        from,
        to,
      ]);
    return rows.map((r) => ({
      start: new Date(r.start_time),
      end: r.end_time ? new Date(r.end_time) : to,
    }));
  }

  private async events(
    manager: EntityManager,
    period: ProductionPeriod,
  ): Promise<StreamedOutputEvent[]> {
    const rows: Array<Record<string, unknown>> = await manager.query(
      OUTPUT_EVENTS_SQL,
      [period.tenantId, period.unitId, period.utcStart, period.utcEnd],
    );
    return rows.map(toOutputEvent);
  }
}
