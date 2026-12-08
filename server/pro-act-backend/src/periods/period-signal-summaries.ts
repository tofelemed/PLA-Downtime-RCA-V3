import { EntityManager, In } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { appConfig } from '../config/app-config';
import { Dec, toDec } from '../domain/actuals/decimal';
import {
  ActualsSource,
  SourceCandidate,
} from '../domain/actuals/period/period-actuals.types';
import { Signal } from '../signals/entities/signal.entity';
import type { SignalInput } from './actuals-inputs.loader';
import { PeriodProductSlice } from './entities/period-product-slice.entity';
import { PeriodSignalSummary } from './entities/period-signal-summary.entity';
import { SliceSignalCandidate } from './slice-signal-candidates';
import { cappedProvenance } from './stored-provenance';

const DAY_MS = 86_400_000;

/**
 * What a signal said about one slice, kept past sample expiry (3.8b, I13): its candidate per stored lag (0 = the
 * slice window; an SME E7 boundary lag otherwise).
 */
export interface StoredSignalSummary {
  signalId: string;
  sliceId: string;
  candidates: Record<number, SourceCandidate>;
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
 * retention run that is due but late never leaves a period half-read. A period whose sample read starts at or
 * before it (period start − the signals' max gap) is computed from its stored summaries only.
 */
export function sampleHorizon(now: Date, sampleRetentionDays: number): Date {
  return new Date(now.getTime() - (sampleRetentionDays - 1) * DAY_MS);
}

/**
 * Whether a sample read starting at `readFrom` (period start − the signals' max gap, the read margin) is answered
 * from the stored summaries (`SAMPLE_RETENTION_DAYS`).
 */
export function pastSampleHorizon(readFrom: Date, now: Date): boolean {
  return readFrom <= sampleHorizon(now, appConfig().SAMPLE_RETENTION_DAYS);
}

/**
 * The rows a sample-based run stores: one per slice × signal × lag of `sliceSignalCandidates` (every signal of a
 * group, each hierarchy lag); candidates read back from summaries are never written back.
 */
export function signalSummariesOf(
  slices: readonly PeriodProductSlice[],
  candidates: readonly SliceSignalCandidate[],
): PeriodSignalSummaryRow[] {
  const byId = new Map(slices.map((slice) => [slice.id, slice]));
  return candidates.flatMap((entry) => {
    const slice = byId.get(entry.sliceId);
    if (!slice || entry.computedFromSamples === null) return [];
    return [
      {
        tenantId: slice.tenantId,
        periodId: slice.periodId,
        sliceId: slice.id,
        signalId: entry.input.signal.id,
        lagSeconds: entry.lagSeconds,
        computedFromSamples: entry.computedFromSamples,
        ...storedColumnsOf(entry.candidate),
      },
    ];
  });
}

type CandidateColumns = Pick<
  PeriodSignalSummaryRow,
  | 'source'
  | 'method'
  | 'label'
  | 'quantity'
  | 'measured'
  | 'estimated'
  | 'uom'
  | 'available'
  | 'observed'
  | 'segments'
  | 'findings'
>;

/**
 * A candidate as stored columns (exact decimals as strings, instants as ISO text); the segment and finding lists capped
 * by `cappedProvenance` (I08 review 1: the figures are the candidate's own, never the capped lists').
 */
export function storedColumnsOf(candidate: SourceCandidate): CandidateColumns {
  const provenance = cappedProvenance(candidate);
  return {
    source: candidate.source,
    method: candidate.method,
    label: candidate.label,
    quantity: candidate.quantity?.toFixed() ?? null,
    measured: candidate.measured.toFixed(),
    estimated: candidate.estimated.toFixed(),
    uom: candidate.uom,
    available: candidate.available,
    observed: candidate.observed.map((piece) => ({
      start: piece.start.toISOString(),
      end: piece.end.toISOString(),
    })),
    segments: provenance.segments,
    findings: provenance.findings,
  };
}

/**
 * The label a row stored before labels were kept: `signal:<id>` for a quantified or (before 5.13a) capped signal, the source name
 * for one the engine could not quantify (as `signalCandidateOf` labels them).
 */
function labelOf(signalId: string, row: CandidateColumns): string {
  if (row.label) return row.label;
  const capped = row.findings.some((f) => f.code === 'too_many_samples');
  return row.quantity === null && !capped ? row.source : `signal:${signalId}`;
}

/** The stored columns back as a candidate (the stored label, gross basis as `signalCandidate`). */
export function candidateOfStored(
  signalId: string,
  row: CandidateColumns,
): SourceCandidate {
  return {
    source: row.source as ActualsSource,
    method: row.method as SourceCandidate['method'],
    label: labelOf(signalId, row),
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

const SUMMARIES_SQL = `SELECT "slice_id", "signal_id", "lag_seconds", "source", "method", "label",
       "quantity"::text AS "quantity", "measured"::text AS "measured", "estimated"::text AS "estimated", "uom",
       "available", "observed", "segments", "findings"
  FROM "period_signal_summaries" WHERE "period_id" = $1
 ORDER BY "slice_id", "signal_id", "lag_seconds"`;

type SummaryRow = CandidateColumns & {
  slice_id: string;
  signal_id: string;
  lag_seconds: number;
};

/**
 * The signal inputs of a period past the sample horizon: one per stored slice × signal (no quantities) with its
 * candidate per lag, and the signal version the summary was computed from. A pair without its slice-window
 * candidate (lag 0) is no input.
 */
export async function loadSignalSummaries(
  manager: EntityManager,
  periodId: string,
): Promise<SignalInput[]> {
  const rows: SummaryRow[] = await manager.query(SUMMARIES_SQL, [periodId]);
  if (rows.length === 0) return [];
  const ids = [...new Set(rows.map((row) => row.signal_id))];
  const signals = await manager.findBy(Signal, { id: In(ids) });
  const byId = new Map(signals.map((signal) => [signal.id, signal]));
  const inputs = new Map<string, SignalInput>();
  for (const row of rows) {
    const signal = byId.get(row.signal_id);
    if (!signal) continue;
    const key = `${row.slice_id}|${row.signal_id}`;
    const input = inputs.get(key) ?? summaryInput(signal, row);
    (input.summary as StoredSignalSummary).candidates[row.lag_seconds] =
      candidateOfStored(row.signal_id, row);
    inputs.set(key, input);
  }
  return [...inputs.values()].filter((input) => input.summary?.candidates[0]);
}

function summaryInput(signal: Signal, row: SummaryRow): SignalInput {
  return {
    signal,
    source: row.source as ActualsSource,
    sampleCount: 0,
    quantities: new Map(),
    versions: 1,
    summary: { signalId: row.signal_id, sliceId: row.slice_id, candidates: {} },
  };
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
