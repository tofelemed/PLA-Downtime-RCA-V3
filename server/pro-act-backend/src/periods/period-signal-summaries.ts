import { EntityManager, In } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { appConfig } from '../config/app-config';
import { Dec, toDec } from '../domain/actuals/decimal';
import {
  ActualsSource,
  SourceCandidate,
} from '../domain/actuals/period/period-actuals.types';
import { Signal } from '../signals/entities/signal.entity';
import type { PeriodInputs, SignalInput } from './actuals-inputs.loader';
import { PeriodProductSlice } from './entities/period-product-slice.entity';
import { PeriodSignalSummary } from './entities/period-signal-summary.entity';
import {
  authoritative,
  sharesWindow,
  signalCandidateOf,
  signalGroupsOf,
} from './period-actuals.compute';

const DAY_MS = 86_400_000;

/** What an authoritative signal said about one slice, kept past sample expiry (3.8b, I13). */
export interface StoredSignalSummary {
  signalId: string;
  sliceId: string;
  candidate: SourceCandidate;
}

/** A `period_signal_summaries` row as written by a sample-based run. */
export type PeriodSignalSummaryRow = Omit<
  PeriodSignalSummary,
  | 'id'
  | 'createdAt'
  | 'createdBy'
  | 'updatedAt'
  | 'updatedBy'
  | 'rowVersion'
  | 'period'
  | 'computedAt'
>;

/**
 * The oldest instant whose samples are surely still kept: one day inside `SAMPLE_RETENTION_DAYS`, so a
 * retention run that is due but late never leaves a period half-read. A period ending at or before it
 * is computed from its stored summaries only.
 */
export function sampleHorizon(now: Date, sampleRetentionDays: number): Date {
  return new Date(now.getTime() - (sampleRetentionDays - 1) * DAY_MS);
}

/** Whether a period ending at `periodEnd` is read from its stored summaries (`SAMPLE_RETENTION_DAYS`). */
export function pastSampleHorizon(periodEnd: Date, now: Date): boolean {
  return periodEnd <= sampleHorizon(now, appConfig().SAMPLE_RETENTION_DAYS);
}

/**
 * One row per slice × authoritative signal (the candidate `computePeriodActuals` uses for the slice's
 * policy source over the slice window); inputs that came from summaries are never written back.
 */
export function signalSummariesOf(
  slices: readonly PeriodProductSlice[],
  inputs: PeriodInputs,
): PeriodSignalSummaryRow[] {
  const rows: PeriodSignalSummaryRow[] = [];
  for (const slice of slices) {
    const window = { from: slice.windowFrom, to: slice.windowTo };
    const groups = signalGroupsOf(slice, inputs, sharesWindow(slice, slices));
    for (const group of groups.values()) {
      const chosen = authoritative(group);
      if (!chosen || chosen.summary) continue;
      const candidate = signalCandidateOf(chosen, window);
      rows.push({
        tenantId: slice.tenantId,
        periodId: slice.periodId,
        sliceId: slice.id,
        signalId: chosen.signal.id,
        computedFromSamples: chosen.samples.length,
        ...storedColumnsOf(candidate),
      });
    }
  }
  return rows;
}

type CandidateColumns = Pick<
  PeriodSignalSummaryRow,
  | 'source'
  | 'method'
  | 'quantity'
  | 'measured'
  | 'estimated'
  | 'uom'
  | 'available'
  | 'observed'
  | 'segments'
  | 'findings'
>;

/** A candidate as stored columns (exact decimals as strings, instants as ISO text). */
export function storedColumnsOf(candidate: SourceCandidate): CandidateColumns {
  return {
    source: candidate.source,
    method: candidate.method,
    quantity: candidate.quantity?.toFixed() ?? null,
    measured: candidate.measured.toFixed(),
    estimated: candidate.estimated.toFixed(),
    uom: candidate.uom,
    available: candidate.available,
    observed: candidate.observed.map((piece) => ({
      start: piece.start.toISOString(),
      end: piece.end.toISOString(),
    })),
    segments: candidate.segments,
    findings: candidate.findings,
  };
}

/** The stored columns back as a candidate (the label and gross basis of `signalCandidate`). */
export function candidateOfStored(
  signalId: string,
  row: CandidateColumns,
): SourceCandidate {
  return {
    source: row.source as ActualsSource,
    method: row.method as SourceCandidate['method'],
    label: `signal:${signalId}`,
    basis: 'gross',
    quantity: toDec(row.quantity),
    reject: null,
    measured: new Dec(row.measured),
    estimated: new Dec(row.estimated),
    uom: row.uom,
    available: row.available,
    observed: row.observed.map((piece) => ({
      start: new Date(piece.start),
      end: new Date(piece.end),
    })),
    segments: row.segments,
    findings: row.findings,
  };
}

const SUMMARIES_SQL = `SELECT "slice_id", "signal_id", "source", "method", "quantity"::text AS "quantity",
       "measured"::text AS "measured", "estimated"::text AS "estimated", "uom", "available",
       "observed", "segments", "findings"
  FROM "period_signal_summaries" WHERE "period_id" = $1
 ORDER BY "slice_id", "signal_id"`;

/**
 * The signal inputs of a period past the sample horizon: one per stored summary (samples `[]`), with the
 * signal version the summary was computed from.
 */
export async function loadSignalSummaries(
  manager: EntityManager,
  periodId: string,
): Promise<SignalInput[]> {
  const rows: Array<
    CandidateColumns & { slice_id: string; signal_id: string }
  > = await manager.query(SUMMARIES_SQL, [periodId]);
  if (rows.length === 0) return [];
  const ids = [...new Set(rows.map((row) => row.signal_id))];
  const signals = await manager.findBy(Signal, { id: In(ids) });
  const byId = new Map(signals.map((signal) => [signal.id, signal]));
  return rows.flatMap((row) => {
    const signal = byId.get(row.signal_id);
    if (!signal) return [];
    const candidate = candidateOfStored(row.signal_id, row);
    return [
      {
        signal,
        source: candidate.source,
        samples: [],
        versions: 1,
        truncated: false,
        summary: { signalId: row.signal_id, sliceId: row.slice_id, candidate },
      },
    ];
  });
}

/**
 * Writes a sample-based run's summaries in its transaction. `replace` (a new run): the period's rows
 * become exactly these; otherwise (an unchanged run reused) only missing rows are added.
 */
export async function saveSignalSummaries(
  manager: EntityManager,
  of: { periodId: string; rows: PeriodSignalSummaryRow[]; replace: boolean },
): Promise<void> {
  if (of.replace) {
    await manager.delete(PeriodSignalSummary, { periodId: of.periodId });
  }
  if (of.rows.length === 0) return;
  const computedAt = new Date();
  // jsonb columns: TypeORM's deep-partial type cannot express open records
  const values = of.rows.map((row) => ({
    ...row,
    computedAt,
  })) as QueryDeepPartialEntity<PeriodSignalSummary>[];
  await manager
    .createQueryBuilder()
    .insert()
    .into(PeriodSignalSummary)
    .values(values)
    .orIgnore()
    .execute();
}
