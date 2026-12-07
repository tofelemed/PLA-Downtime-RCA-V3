import { EntityManager } from 'typeorm';
import { appConfig } from '../config/app-config';
import { EngineSample } from '../domain/actuals/actuals.types';
import { ActualsSource } from '../domain/actuals/period/period-actuals.types';
import { Signal } from '../signals/entities/signal.entity';
import { SampleStore } from '../signals/sample-store';
import type { SignalInput } from './actuals-inputs.loader';
import { ProductionPeriod } from './entities/production-period.entity';
import {
  loadSignalSummaries,
  pastSampleHorizon,
} from './period-signal-summaries';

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

/** `lagSeconds`: the longest SME E7 boundary lag of the policy — samples are read that much later too. */
export async function loadSignalInputs(
  manager: EntityManager,
  samples: SampleStore,
  of: { period: ProductionPeriod; lagSeconds: number; now: Date },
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

/** One input per signal (connection and source key) with a policy source, its latest version and samples. */
async function withSamples(
  manager: EntityManager,
  samples: SampleStore,
  of: { period: ProductionPeriod; versions: Signal[]; lagSeconds: number },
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
    const source = sourceOf(
      types.get(latest.connectionId),
      latest.semanticType,
    );
    if (!source) continue;
    const read = await readSamples(manager, samples, { ...of, group });
    inputs.push({ signal: latest, source, versions: group.length, ...read });
  }
  return inputs;
}

/** The latest sample revisions of every version in `[start − maxGap, end + maxGap + lag]`, capped per period. */
async function readSamples(
  manager: EntityManager,
  samples: SampleStore,
  of: { period: ProductionPeriod; group: Signal[]; lagSeconds: number },
): Promise<{ samples: EngineSample[]; truncated: boolean }> {
  const { period, group } = of;
  const margin = group[group.length - 1].maxGapSeconds * 1000;
  const lag = of.lagSeconds * 1000;
  const all: EngineSample[] = [];
  let truncated = false;
  // samples read per signal for one period at most (more → `too_many_samples`, not quantified)
  const cap = appConfig().PERIOD_SAMPLE_CAP;
  for (const version of group) {
    const rows = await samples.latestSamples(manager, {
      tenantId: period.tenantId,
      signalId: version.id,
      from: new Date(period.utcStart.getTime() - margin),
      to: new Date(period.utcEnd.getTime() + margin + lag),
      limit: cap + 1,
    });
    truncated ||= rows.length > cap;
    all.push(
      ...rows.map((row) => ({
        at: row.observedAt,
        value: row.value,
        quality: row.quality,
      })),
    );
  }
  all.sort((a, b) => a.at.getTime() - b.at.getTime());
  return { samples: all, truncated };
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

/** Policy source of a signal: PI counters / rates, MQTT and Kafka signals; other connections none. */
export function sourceOf(
  connectionType: string | undefined,
  semanticType: string,
): ActualsSource | null {
  if (connectionType === 'pi_web_api') {
    return semanticType === 'counter' ? 'pi_counter' : 'pi_rate';
  }
  if (connectionType === 'mqtt' || connectionType === 'kafka')
    return connectionType;
  return null;
}
