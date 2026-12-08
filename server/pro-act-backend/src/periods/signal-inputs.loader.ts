import { EntityManager } from 'typeorm';
import { appConfig } from '../config/app-config';
import { EngineSample, TimeWindow } from '../domain/actuals/actuals.types';
import { ActualsSource } from '../domain/actuals/period/period-actuals.types';
import { Signal } from '../signals/entities/signal.entity';
import { SampleStore } from '../signals/sample-store';
import { engineSignalOf } from '../signals/signal-preview.service';
import type { SignalInput } from './actuals-inputs.loader';
import { ProductionPeriod } from './entities/production-period.entity';
import {
  loadSignalSummaries,
  pastSampleHorizon,
} from './period-signal-summaries';
import { WindowQuantities } from './signal-windows';

/**
 * The signal inputs of a period and where they came from: `samples`, or `summaries` once the sample read
 * (period start − the signals' max gap) lies past the sample horizon. `summariesMissing`: past the horizon, the unit
 * has counter / rate signals over the period but no summary was stored (the runner keeps its current run).
 */
export interface LoadedSignals {
  signals: SignalInput[];
  from: 'samples' | 'summaries';
  summariesMissing: boolean;
}

/**
 * `lagSeconds`: the longest SME E7 boundary lag of the policy — samples are read that much later too. `windowsFor`:
 * the windows a signal of a source is quantified over (`quantifiedWindows`, I08 5.13a-b).
 */
export async function loadSignalInputs(
  manager: EntityManager,
  samples: SampleStore,
  of: {
    period: ProductionPeriod;
    lagSeconds: number;
    now: Date;
    windowsFor: (source: ActualsSource) => readonly TimeWindow[];
  },
): Promise<LoadedSignals> {
  const { period } = of;
  const versions = await signalVersions(manager, period);
  if (readsSummaries(period, versions, of.now)) {
    const signals = await loadSignalSummaries(manager, period.id);
    return {
      signals,
      from: 'summaries',
      summariesMissing: versions.length > 0 && signals.length === 0,
    };
  }
  const signals = await withSamples(manager, samples, {
    period,
    versions,
    lagSeconds: of.lagSeconds,
    windowsFor: of.windowsFor,
  });
  return { signals, from: 'samples', summariesMissing: false };
}

/**
 * Whether the period's sample read starts past the sample horizon: its start less the longest `maxGapSeconds` of
 * the signal versions (the read margin), so a period whose margin samples may be gone is read from summaries.
 */
export function readsSummaries(
  period: Pick<ProductionPeriod, 'utcStart'>,
  versions: ReadonlyArray<Pick<Signal, 'maxGapSeconds'>>,
  now: Date,
): boolean {
  const marginMs =
    Math.max(0, ...versions.map((version) => version.maxGapSeconds)) * 1000;
  return pastSampleHorizon(new Date(period.utcStart.getTime() - marginMs), now);
}

/** Counter and rate signal versions of the unit in force over the period, oldest version first. */
function signalVersions(
  manager: EntityManager,
  period: ProductionPeriod,
): Promise<Signal[]> {
  return manager
    .getRepository(Signal)
    .createQueryBuilder('g')
    .where('g.tenantId = :tenantId AND g.unitId = :unitId', {
      tenantId: period.tenantId,
      unitId: period.unitId,
    })
    .andWhere(`g.semanticType IN ('counter', 'rate')`)
    .andWhere(
      'g.effectiveFrom < :to AND (g.effectiveTo IS NULL OR g.effectiveTo > :from)',
      { from: period.utcStart, to: period.utcEnd },
    )
    .orderBy('g.version', 'ASC')
    .getMany();
}

/** One input per signal (connection and source key) with a policy source, its latest version and its quantities. */
async function withSamples(
  manager: EntityManager,
  samples: SampleStore,
  of: QuantifyContext & { versions: Signal[] },
): Promise<SignalInput[]> {
  if (of.versions.length === 0) return [];
  const types = await connectionTypes(manager, of.versions);
  const groups = new Map<string, Signal[]>();
  for (const version of of.versions) {
    const key = `${version.connectionId}|${version.sourceKey}`;
    groups.set(key, [...(groups.get(key) ?? []), version]);
  }
  const inputs: SignalInput[] = [];
  for (const group of groups.values()) {
    const latest = group[group.length - 1];
    const source = sourceOf(types.get(latest.connectionId));
    if (!source) continue;
    const read = await quantifyGroup(manager, samples, {
      ...of,
      group,
      source,
    });
    inputs.push({ signal: latest, source, versions: group.length, ...read });
  }
  return inputs;
}

interface QuantifyContext {
  period: ProductionPeriod;
  lagSeconds: number;
  windowsFor: (source: ActualsSource) => readonly TimeWindow[];
}

/**
 * The latest sample revisions of every version in `[start − maxGap, end + maxGap + lag]`, all of them (5.13a, I08),
 * folded page by page into the latest version's quantities over every window (5.13a-b): memory is a page per
 * version plus the run-length provenance. Past the `PERIOD_SAMPLE_MAX_TOTAL` security bound: `truncated`, not
 * quantified.
 */
async function quantifyGroup(
  manager: EntityManager,
  samples: SampleStore,
  of: QuantifyContext & { group: Signal[]; source: ActualsSource },
): Promise<Pick<SignalInput, 'sampleCount' | 'quantities' | 'truncated'>> {
  const { period, group } = of;
  const latest = group[group.length - 1];
  const margin = latest.maxGapSeconds * 1000;
  const config = appConfig();
  const sink = new WindowQuantities(
    engineSignalOf(latest),
    of.windowsFor(of.source),
  );
  const read = await foldSamples(manager, samples, {
    tenantId: period.tenantId,
    signalIds: group.map((version) => version.id),
    from: new Date(period.utcStart.getTime() - margin),
    to: new Date(period.utcEnd.getTime() + margin + of.lagSeconds * 1000),
    pageSize: config.PERIOD_SAMPLE_PAGE_SIZE,
    maxTotal: config.PERIOD_SAMPLE_MAX_TOTAL,
    sink,
  });
  if (read.truncated) {
    // as before 5.13a-b: a truncated signal kept no samples (`computedFromSamples` 0)
    return { sampleCount: 0, quantities: new Map(), truncated: true };
  }
  return {
    sampleCount: read.count,
    quantities: sink.finish(),
    truncated: false,
  };
}

/**
 * Every latest sample revision of the signal versions in `[from, to]`, merged in time order (an instant two versions
 * share: the older version first) and pushed to `sink`, each version read in keyset pages of `pageSize` (5.13a: a
 * page shorter than asked is the last). More than `maxTotal` samples → `truncated`: reading stops there.
 */
export async function foldSamples(
  manager: EntityManager,
  samples: SampleStore,
  query: {
    tenantId: string;
    signalIds: readonly string[];
    from: Date;
    to: Date;
    pageSize: number;
    maxTotal: number;
    sink: Pick<WindowQuantities, 'push'>;
  },
): Promise<{ count: number; truncated: boolean }> {
  const cursors = query.signalIds.map(
    (signalId) => new PageCursor(manager, samples, { ...query, signalId }),
  );
  let count = 0;
  for (;;) {
    const next = await earliest(cursors);
    if (!next) return { count, truncated: false };
    count += 1;
    if (count > query.maxTotal) return { count, truncated: true };
    query.sink.push(next);
  }
}

/** Takes the earliest head sample of the cursors (ties: the first cursor, the older version); null when all are done. */
async function earliest(cursors: PageCursor[]): Promise<EngineSample | null> {
  let best: PageCursor | null = null;
  let bestSample: EngineSample | null = null;
  for (const cursor of cursors) {
    const head = await cursor.head();
    if (head && (!bestSample || head.at.getTime() < bestSample.at.getTime())) {
      best = cursor;
      bestSample = head;
    }
  }
  best?.take();
  return bestSample;
}

/**
 * One signal version's samples in keyset pages, one page in memory. A full page whose last instant is not past
 * the previous cursor would read the same rows again (sub-millisecond instants): an error, never an endless loop.
 */
class PageCursor {
  private page: EngineSample[] = [];
  private index = 0;
  private after: Date | null = null;
  private last = false;

  constructor(
    private readonly manager: EntityManager,
    private readonly samples: SampleStore,
    private readonly query: {
      tenantId: string;
      signalId: string;
      from: Date;
      to: Date;
      pageSize: number;
    },
  ) {}

  async head(): Promise<EngineSample | null> {
    if (this.index >= this.page.length && !this.last) await this.read();
    return this.index < this.page.length ? this.page[this.index] : null;
  }

  take(): void {
    this.index += 1;
  }

  private async read(): Promise<void> {
    const rows = await this.samples.samplesPage(this.manager, {
      tenantId: this.query.tenantId,
      signalId: this.query.signalId,
      after: this.after,
      from: this.query.from,
      to: this.query.to,
      limit: this.query.pageSize,
    });
    this.page = rows.map((row) => ({
      at: row.observedAt,
      value: row.value,
      quality: row.quality,
    }));
    this.index = 0;
    if (rows.length < this.query.pageSize) {
      this.last = true;
      return;
    }
    const next = rows[rows.length - 1].observedAt;
    if (this.after && next.getTime() <= this.after.getTime()) {
      throw new Error(
        `signal ${this.query.signalId}: sample page cursor did not advance past ${this.after.toISOString()}`,
      );
    }
    this.after = next;
  }
}

async function connectionTypes(
  manager: EntityManager,
  signals: Signal[],
): Promise<Map<string, string>> {
  const ids = [...new Set(signals.map((signal) => signal.connectionId))];
  const rows: Array<{ id: string; source_type: string }> = await manager.query(
    `SELECT "id", "source_type" FROM "integration_connections" WHERE "id" = ANY($1::uuid[])`,
    [ids],
  );
  return new Map(rows.map((row) => [row.id, row.source_type]));
}

/**
 * Policy source of a signal: MQTT and Kafka signals; other connections none. A signal of a stored PI connection is
 * no candidate since P8 8.1a (the PI connector is gone; `pi_counter` / `pi_rate` stay readable in stored policies).
 */
export function sourceOf(
  connectionType: string | undefined,
): ActualsSource | null {
  if (connectionType === 'mqtt' || connectionType === 'kafka')
    return connectionType;
  return null;
}
