import { Logger } from '@nestjs/common';
import { EntityManager, IsNull } from 'typeorm';
import { loadCadenceRows } from '../cadence/unit-cadence.loader';
import { PeriodAccountingInput } from '../domain/accounting/accounting.types';
import { cadenceOn, CadenceRow } from '../domain/cadence/unit-cadence';
import {
  AccountingPoliciesService,
  EnginePolicies,
} from '../periods/accounting-policies.service';
import { PeriodProductSlice } from '../periods/entities/period-product-slice.entity';
import { ProductionPeriod } from '../periods/entities/production-period.entity';
import { LossBasis, unitLossBasis } from '../periods/loss-accounting-policy';
import { PERIOD_RETIRED } from '../periods/period-retirement';
import {
  LoadedValuation,
  loadValuationContext,
} from '../valuation/valuation-context.loader';
import { SliceOwner } from '../valuation/run-valuation';
import {
  AccountingInputs,
  AccountingInputsLoader,
} from './accounting-inputs.loader';
import { declaredPolicyOf } from './declared-policy';
import type { AccountingOutcome } from './accounting-run.service';
import { hashOf } from './run-input-hash';

/** What a calculation run reads, frozen: period, engine policies, inputs, valuation, the unit's basis and the hash. */
export interface Prepared {
  period: ProductionPeriod;
  /** the engine policies; `refs` include the PLA cadence row that applies (P4 4.2b) */
  engine: EnginePolicies;
  inputs: AccountingInputs;
  /** slice id → profile id (valuation of quantity bases) */
  profiles: Map<string, SliceOwner>;
  valuation: LoadedValuation;
  /** the unit's basis on the period's date (D-P4-2), recorded on the run */
  lossBasis: LossBasis;
  inputHash: string;
}

const logger = new Logger('AccountingRun');

/** A job on a period a cadence switch or a calendar rebuild retired ends without writing (P4 4.5). */
export function retiredOutcome(periodId: string): AccountingOutcome {
  logger.log(`Period ${periodId}: ${PERIOD_RETIRED}, nothing written`);
  return {
    runId: null,
    reused: false,
    slices: 0,
    calculationRunId: null,
    calculation: PERIOD_RETIRED,
  };
}

export interface RunPreparationDeps {
  policies: AccountingPoliciesService;
  loader: AccountingInputsLoader;
}

/** Period, slices, engine policies with the unit's cadence, the frozen inputs, the valuation and their hash. */
export async function prepareRun(
  manager: EntityManager,
  deps: RunPreparationDeps,
  input: { periodId: string; actualsRunId: string | null },
): Promise<Prepared> {
  const period = await manager.findOneByOrFail(ProductionPeriod, {
    id: input.periodId,
  });
  const slices = await manager.find(PeriodProductSlice, {
    where: { periodId: period.id, supersededAt: IsNull() },
    order: { windowFrom: 'ASC', productId: 'ASC' },
  });
  const { engine, lossBasis } = await engineWithCadence(manager, deps, period);
  const inputs = await deps.loader.load(
    manager,
    period,
    slices,
    input.actualsRunId,
  );
  const valuation = await valuationOf(manager, period, slices, inputs);
  return {
    period,
    engine,
    inputs,
    profiles: new Map(
      slices.map((s) => [
        s.id,
        { profileId: s.profileId, productId: s.productId },
      ]),
    ),
    valuation,
    lossBasis,
    inputHash: hashOf(period, inputs, { engine, valuation }),
  };
}

/**
 * The engine policies at the period start and the unit's basis on its date: declared when the version in force says
 * so and a PLA cadence row applies, whose ref `{ id, kind: 'unit_period_grain', version: 1 }` joins the policy refs.
 */
async function engineWithCadence(
  manager: EntityManager,
  deps: RunPreparationDeps,
  period: ProductionPeriod,
): Promise<{ engine: EnginePolicies; lossBasis: LossBasis }> {
  const scope = { tenantId: period.tenantId, unitId: period.unitId };
  const [engine, rows] = await Promise.all([
    deps.policies.resolveEngine(manager, scope, period.utcStart),
    loadCadenceRows(manager, {
      tenantId: period.tenantId,
      unitIds: [period.unitId],
    }),
  ]);
  const row: CadenceRow | null = cadenceOn(
    rows,
    period.unitId,
    period.localDate,
  );
  const refs = row
    ? [...engine.refs, { id: row.id, kind: 'unit_period_grain', version: 1 }]
    : engine.refs;
  return {
    engine: { ...engine, refs },
    lossBasis: unitLossBasis(engine.lossAccounting, row),
  };
}

function valuationOf(
  manager: EntityManager,
  period: ProductionPeriod,
  slices: PeriodProductSlice[],
  inputs: AccountingInputs,
): Promise<LoadedValuation> {
  return loadValuationContext(manager, period, {
    profileIds: slices.flatMap((s) => (s.profileId ? [s.profileId] : [])),
    productIds: slices.map((s) => s.productId),
    impactCodeIds: inputs.events.flatMap((e) =>
      e.impactCodeId ? [e.impactCodeId] : [],
    ),
  });
}

/** The engine's input for a prepared period: the frozen inputs and the policy applied with the unit's basis. */
export function engineInput(
  prepared: Pick<Prepared, 'period' | 'inputs' | 'engine' | 'lossBasis'>,
): PeriodAccountingInput {
  const { period, inputs, engine } = prepared;
  return {
    window: { start: period.utcStart, end: period.utcEnd },
    periodExcluded: period.isExcluded,
    periodExclusionKind: period.exclusionKind,
    schedule: inputs.schedule,
    events: inputs.events,
    period: inputs.period,
    slices: inputs.slices,
    asOf: inputs.asOf,
    transitionStandards: inputs.transitionStandards,
    streamRuns: inputs.streamRuns,
    streams: inputs.streams,
    flow: inputs.flow,
    occurrences: inputs.kpi.occurrences,
    reasonComponents: inputs.reasonComponents,
    notPlantCodes: inputs.notPlantCodes,
    policy: {
      ...declaredPolicyOf(engine.lossAccounting, prepared.lossBasis),
      microStopSeconds: engine.oee.microStopSeconds,
      microStopSecondsByAssetClass: engine.oee.microStopSecondsByAssetClass,
      tripReasonCodes: engine.oee.tripReasonCodes,
      derateComponent: engine.oee.derateComponent,
      overlapAllocation: engine.oee.overlapAllocation,
      transitionAllowanceInPlan: engine.oee.transitionAllowanceInPlan,
      plannedStopsInsideScheduleReduceAvailability:
        engine.oee.plannedStopsInsideScheduleReduceAvailability,
      epsilon: String(engine.tolerance.epsilon),
    },
  };
}
