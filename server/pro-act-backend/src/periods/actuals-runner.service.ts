import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, IsNull } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { enqueueOutbox } from '../common/outbox/outbox-writer';
import { SliceActuals } from '../domain/actuals/period/period-actuals.types';
import { Dec } from '../domain/actuals/decimal';
import {
  AccountingPoliciesService,
  ResolvedPolicies,
} from './accounting-policies.service';
import { actualsInputHash } from './actuals-input-hash';
import { isRetired, PERIOD_RETIRED } from './period-retirement';
import { ActualsInputsLoader } from './actuals-inputs.loader';
import { recordAuthorityTransitions } from './authority-transitions.recorder';
import { ActualsResult } from './entities/actuals-result.entity';
import { ActualsRun } from './entities/actuals-run.entity';
import { PeriodProductSlice } from './entities/period-product-slice.entity';
import {
  ProductionPeriod,
  ReadinessState,
} from './entities/production-period.entity';
import { computePeriodActuals } from './period-actuals.compute';
import {
  saveSignalSummaries,
  signalSummariesOf,
} from './period-signal-summaries';
import {
  hierarchyLags,
  SliceSignalCandidate,
  sliceSignalCandidates,
} from './slice-signal-candidates';
import { quantifiedWindows } from './signal-windows';
import { cappedProvenance } from './stored-provenance';

/** Bumped when the period engine's rules change (recorded on every run). */
// 2.4.2: SME E3 — lot dispositions classify rejects; rework acceptance and recovery are not first-pass good
// 2.4.3: SME E7 — ranked measurement sources per boundary, substitution flag, boundary checks, approved estimate rank
// 2.4.4: SME E6 — outputs attributed to products by stream run and lot (silo / packaging keep the grade made)
// 2.4.5: 3.9 (I06, I07) — manual output events are the `manual` candidate; the stale step-down rule is gone
// 2.4.6: P3 fix wave — signals hash as their per-slice candidates; summaries keep every signal and lag; horizon by
//        the read margin; a period past the horizon without summaries keeps its run
// 2.4.7: P5 5.10 (I04) — output events grouped by origin (pi / mqtt / manual), each candidate reads its own only;
//        MQTT output events are the mqtt candidate when the unit has no MQTT signal
// 2.4.8: P5 5.13a (I08) — no sample cap: every signal sample is read in keyset pages; `too_many_samples` is gone
// 2.4.9: P5 5.13a security review — past PERIOD_SAMPLE_MAX_TOTAL a signal is not quantified (`too_many_samples`)
// 2.5.0: P5 5.4 — output-event units compared by the shared normaliser (whitespace removed, case ignored)
// 2.5.1: P5 5.3b (P03) — evidence of a product no slice carries is reported (`other_product_evidence`), never dropped
// 2.6.0: P5 phase merge — minor bump over fix/foundation's 2.4.6 for the P5 actuals changes (2.4.7–2.5.1)
// 2.6.1: P5 review M8 — a grade transition carries in for at most CARRY_IN_HORIZON_DAYS (31); a product code shared by
//        a plant product and an enabled organisation grade resolves to the plant's own product
// 2.6.2: P7 7.3b (P08) — default product from any approved profile mode; `normal` wins within a product
// 2.7.0: P8 8.1a — PI signal sources removed: a signal of a stored PI connection is no candidate (pi_counter / pi_rate)
// 2.7.1: P8 8.1b — external report candidate removed (I17 moot): report lines are no longer an input
// 2.7.2: P7+P8 merge — both sides bumped from 2.6.1 (P7 2.6.2, P8-A 2.7.0–2.7.1); one patch past both
// 2.8.0: I08 5.13a-b (ruling 8 Dec: coalesced provenance) — signal provenance is run-length: touching segments of one
//        kind and basis, touching observed intervals and touching gap / bad-quality / out-of-range exceptions are one
//        entry each (figures unchanged); signals are folded page by page over their source's slice and lag windows;
//        stored provenance lists keep PROVENANCE_ENTRY_MAX entries each (info `too_many_samples`, figures unaffected)
export const ACTUALS_ENGINE_VERSION = '2.8.0';

/** Finding of a run that kept the current run: past the sample horizon, the unit's signals left no summary. */
export const SIGNAL_SUMMARIES_MISSING = 'signal_summaries_missing';

/** Message type: a period has a new actuals run (2.5 / realtime consumers). */
export const PERIOD_ACTUALS_COMPUTED = 'PeriodActualsComputed';

interface RunDraft {
  inputHash: string;
  policies: ResolvedPolicies;
  results: Map<string, SliceActuals>;
  trigger: { reason: string; requestedBy: string | null };
  supersedes: string | null;
}

export interface RunOutcome {
  runId: string | null;
  reused: boolean;
  slices: number;
  /** why the current run was kept without computing (e.g. `signal_summaries_missing`); absent = none */
  findings?: string[];
}

/**
 * `ActualsRunner.run(periodId)` of plan 2.4: loads the period's inputs, hashes them, and — only when the
 * hash differs from the current run's — computes every active slice and writes one immutable
 * `actuals_runs` row with its `actuals_results` (ACT06 / T44: an unchanged input set reuses the current
 * result, so loss-explanation edits never create a new actuals revision). The period points at its
 * current run; readiness is `complete_inputs` once the period has ended and every slice is complete
 * with the required coverage.
 */
@Injectable()
export class ActualsRunnerService {
  private readonly logger = new Logger(ActualsRunnerService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly policies: AccountingPoliciesService,
    private readonly loader: ActualsInputsLoader,
  ) {}

  run(
    periodId: string,
    trigger: { reason: string; requestedBy: string | null },
  ): Promise<RunOutcome> {
    return this.dataSource.transaction((manager) =>
      this.runIn(manager, periodId, trigger),
    );
  }

  /**
   * `now` decides the sample horizon (3.8b): a period whose sample read lies past it is computed from stored
   * summaries; when none was stored although the unit has signals, the current run is kept (never computed
   * without its signals) with the finding `signal_summaries_missing` (P3 fix wave, ruling I-1).
   */
  async runIn(
    manager: EntityManager,
    periodId: string,
    trigger: { reason: string; requestedBy: string | null },
    now = new Date(),
  ): Promise<RunOutcome> {
    if (await isRetired(manager, periodId)) {
      this.logger.log(`Period ${periodId}: ${PERIOD_RETIRED}, nothing written`);
      return {
        runId: null,
        reused: false,
        slices: 0,
        findings: [PERIOD_RETIRED],
      };
    }
    const { period, slices, policies, inputs, candidates } = await this.read(
      manager,
      periodId,
      now,
    );
    const current = period.currentActualsRunId
      ? await manager.findOneBy(ActualsRun, { id: period.currentActualsRunId })
      : null;
    if (inputs.signalSummariesMissing) {
      this.logger.warn(
        `Period ${period.id} is past the sample horizon with no signal summaries; its current run is kept`,
      );
      return {
        runId: current?.id ?? null,
        reused: current !== null,
        slices: slices.length,
        findings: [SIGNAL_SUMMARIES_MISSING],
      };
    }
    const inputHash = actualsInputHash(ACTUALS_ENGINE_VERSION, {
      slices,
      inputs,
      policies,
      candidates,
    });
    const summaries = { period, slices, candidates };
    if (current && current.inputHash === inputHash) {
      await keepSignalSummaries(manager, summaries, false);
      return { runId: current.id, reused: true, slices: slices.length };
    }
    const results = computePeriodActuals(slices, inputs, policies);
    const run = await this.persist(manager, period, {
      inputHash,
      policies,
      results,
      trigger,
      supersedes: current?.id ?? null,
    });
    await keepSignalSummaries(manager, summaries, true);
    return { runId: run.id, reused: false, slices: slices.length };
  }

  /**
   * One-time summary write (P3 fix wave, ruling I-1a): a period whose samples are still inside the horizon gets the
   * summaries it lacks, in its own lock, without a run. Returns the rows added (0 past the horizon).
   */
  async backfillSummaries(periodId: string, now: Date): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      const { period, slices, inputs, candidates } = await this.read(
        manager,
        periodId,
        now,
      );
      if (inputs.signalsFrom === 'summaries') return 0;
      const rows = signalSummariesOf(slices, candidates);
      await saveSignalSummaries(manager, {
        periodId: period.id,
        rows,
        replace: false,
      });
      return rows.length;
    });
  }

  /** The locked period, its slices, policies and inputs, and the per-slice signal candidates. */
  private async read(manager: EntityManager, periodId: string, now: Date) {
    const { period, slices } = await lockPeriod(manager, periodId);
    const policies = await this.policies.resolve(
      manager,
      { tenantId: period.tenantId, unitId: period.unitId },
      period.utcStart,
    );
    const lags = hierarchyLags(policies.sourceAuthority);
    const inputs = await this.loader.load(manager, period, {
      lagSeconds: maxLagSeconds(policies),
      now,
      windowsFor: (source) => quantifiedWindows(slices, lags, source),
    });
    const candidates = sliceSignalCandidates(slices, inputs, lags);
    return { period, slices, policies, inputs, candidates };
  }

  private async persist(
    manager: EntityManager,
    period: ProductionPeriod,
    draft: RunDraft,
  ): Promise<ActualsRun> {
    const computedAt = new Date();
    const run = await manager.save(
      manager.create(ActualsRun, {
        tenantId: period.tenantId,
        periodId: period.id,
        trigger: draft.trigger.reason.slice(0, 64),
        inputHash: draft.inputHash,
        engineVersion: ACTUALS_ENGINE_VERSION,
        policyVersions: draft.policies.refs,
        requestedBy: draft.trigger.requestedBy,
        createdBy: draft.trigger.requestedBy,
        supersedesRunId: draft.supersedes,
        computedAt,
      }),
    );
    const rows = [...draft.results].map(([sliceId, actuals]) =>
      resultRow(period, { runId: run.id, computedAt }, sliceId, actuals),
    );
    // jsonb columns: TypeORM's deep-partial type cannot express open records
    if (rows.length > 0)
      await manager.insert(
        ActualsResult,
        rows as QueryDeepPartialEntity<ActualsResult>[],
      );
    await manager.update(ProductionPeriod, period.id, {
      currentActualsRunId: run.id,
      stateReadiness: readinessOf(period, draft.results, draft.policies),
    });
    await recordComputed(manager, period, run.id, draft.supersedes);
    // plan 1.10 step 5: fallback / return-to-primary banner events of the products whose authority moved
    await recordAuthorityTransitions(manager, {
      period,
      runId: run.id,
      supersededRunId: draft.supersedes,
    });
    return run;
  }
}

/** The period (row-locked: one run at a time per period) and its active slices; 404 when gone. */
async function lockPeriod(
  manager: EntityManager,
  periodId: string,
): Promise<{ period: ProductionPeriod; slices: PeriodProductSlice[] }> {
  const period = await manager.findOne(ProductionPeriod, {
    where: { id: periodId },
    lock: { mode: 'pessimistic_write' },
  });
  if (!period) {
    throw new NotFoundException({
      code: 'NOT_FOUND',
      message: 'Period not found',
    });
  }
  const slices = await manager.find(PeriodProductSlice, {
    where: { periodId, supersededAt: IsNull() },
    order: { windowFrom: 'ASC', productId: 'ASC' },
  });
  return { period, slices };
}

/**
 * 3.8b (I13): a sample-based run keeps what each signal said per slice and lag, in its transaction — a new run
 * replaces the period's summaries, a reused run only fills missing ones (periods computed before summaries
 * existed). A run past the sample horizon read the summaries (no candidate from samples) and writes nothing.
 */
async function keepSignalSummaries(
  manager: EntityManager,
  of: {
    period: ProductionPeriod;
    slices: PeriodProductSlice[];
    candidates: SliceSignalCandidate[];
  },
  replace: boolean,
): Promise<void> {
  if (of.candidates.some((entry) => entry.computedFromSamples === null)) return;
  await saveSignalSummaries(manager, {
    periodId: of.period.id,
    rows: signalSummariesOf(of.slices, of.candidates),
    replace,
  });
}

/** Outbox `PeriodActualsComputed`, committed with the run (2.5 / realtime consumers). */
async function recordComputed(
  manager: EntityManager,
  period: ProductionPeriod,
  runId: string,
  supersededRunId: string | null,
): Promise<void> {
  await enqueueOutbox(manager, [
    {
      tenantId: period.tenantId,
      aggregateType: 'production_period',
      aggregateId: period.id,
      type: PERIOD_ACTUALS_COMPUTED,
      payload: {
        periodId: period.id,
        unitId: period.unitId,
        actualsRunId: runId,
        supersededRunId,
        utcStart: period.utcStart.toISOString(),
        utcEnd: period.utcEnd.toISOString(),
      },
    },
  ]);
}

/** I08 review 1: the stored provenance lists capped; the figures above are computed from the full lists. */
function storedLists(
  actuals: SliceActuals,
): Pick<ActualsResult, 'sourceSegments' | 'exceptions'> {
  const capped = cappedProvenance({
    segments: actuals.sourceSegments,
    findings: actuals.findings,
  });
  return { sourceSegments: capped.segments, exceptions: capped.findings };
}

function resultRow(
  period: ProductionPeriod,
  run: { runId: string; computedAt: Date },
  sliceId: string,
  actuals: SliceActuals,
): Partial<ActualsResult> {
  const { runId, computedAt } = run;
  return {
    tenantId: period.tenantId,
    actualsRunId: runId,
    periodId: period.id,
    sliceId,
    gross: actuals.gross,
    good: actuals.good,
    reject: actuals.reject,
    reworkAccepted: actuals.reworkAccepted,
    uom: actuals.uom,
    basis: actuals.basis,
    method: actuals.method,
    coverageRatio: actuals.coverageRatio,
    measuredQty: actuals.measuredQty,
    estimatedQty: actuals.estimatedQty,
    qualityState: actuals.qualityState,
    ...storedLists(actuals),
    coverage: actuals.coverage,
    adjustmentIds: actuals.adjustmentIds,
    qualityClasses: actuals.qualityClasses ?? null,
    substitution: actuals.substitution ?? null,
    computedAt,
  };
}

/** The longest boundary lag of the SME E7 hierarchy in force (0 without one). */
function maxLagSeconds(policies: ResolvedPolicies): number {
  const entries = policies.sourceAuthority.measurementHierarchy?.entries ?? [];
  return Math.max(
    0,
    ...entries.map((entry) => entry.boundaryAdjustment?.lagSeconds ?? 0),
  );
}

/** Display readiness (the workflow itself is 2.8): ended, and every slice complete with enough coverage. */
function readinessOf(
  period: ProductionPeriod,
  results: Map<string, SliceActuals>,
  policies: ResolvedPolicies,
): ReadinessState {
  if (period.stateReadiness === 'reconciled') return 'reconciled';
  if (period.utcEnd.getTime() > Date.now() || results.size === 0) return 'open';
  const required = new Dec(policies.coverageGate.requiredCoverageRatio);
  const ready = [...results.values()].every(
    (r) =>
      r.qualityState === 'complete' &&
      r.coverageRatio !== null &&
      new Dec(r.coverageRatio).gte(required),
  );
  return ready ? 'complete_inputs' : 'open';
}
