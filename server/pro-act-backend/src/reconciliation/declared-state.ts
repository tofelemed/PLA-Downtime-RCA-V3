import { EntityManager, In } from 'typeorm';
import { Dec, toDec } from '../domain/actuals/decimal';
import { CalculationRun } from '../accounting/entities/calculation-run.entity';
import {
  LossBasis,
  parseLossAccounting,
  runLossBasis,
} from '../periods/loss-accounting-policy';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { ReconciliationLine } from './entities/reconciliation-line.entity';
import {
  lossWeightTotal,
  storedReasonWeights,
} from '../domain/events/reason-weights';

/**
 * The loss basis the run was calculated with: its recorded basis (P4), else the `loss_accounting` version its policy
 * snapshot names under the legacy accounting-unit rule — never re-resolved, so a policy change after the run cannot
 * desynchronise the gates from the figures. No run, or a run without that version (older than declared mode), is
 * `computed`.
 */
export async function lossBasisOfRun(
  manager: EntityManager,
  run: CalculationRun | null,
  unitId: string,
): Promise<LossBasis> {
  if (run?.lossBasis) return run.lossBasis;
  const ref = run?.policyVersions.find((p) => p.kind === 'loss_accounting');
  if (!ref) return 'computed';
  const stored = await manager.findOneBy(AccountingPolicy, { id: ref.id });
  return stored
    ? runLossBasis(
        { lossBasis: null },
        parseLossAccounting(stored.body),
        unitId,
      )
    : 'computed';
}

/**
 * The loss basis of each run (by run id), for a page of runs in one query: its recorded basis, else its policy
 * snapshot under the legacy rule; a run without either is `computed`.
 */
export async function lossBasesOfRuns(
  manager: EntityManager,
  runs: ReadonlyArray<
    Pick<CalculationRun, 'id' | 'policyVersions'> &
      Partial<Pick<CalculationRun, 'lossBasis'>>
  >,
  unitOf: (runId: string) => string,
): Promise<Map<string, LossBasis>> {
  const refOf = (run: Pick<CalculationRun, 'policyVersions'>) =>
    run.policyVersions.find((p) => p.kind === 'loss_accounting')?.id;
  const ids = [...new Set(runs.flatMap((r) => refOf(r) ?? []))];
  const stored = ids.length
    ? await manager.find(AccountingPolicy, { where: { id: In(ids) } })
    : [];
  const bodies = new Map(
    stored.map((p) => [p.id, parseLossAccounting(p.body)]),
  );
  return new Map(
    runs.map((run): [string, LossBasis] => {
      const policy = bodies.get(refOf(run) ?? '');
      const legacy = policy
        ? runLossBasis({ lossBasis: null }, policy, unitOf(run.id))
        : 'computed';
      return [run.id, run.lossBasis ?? legacy];
    }),
  );
}

/**
 * Loss budget of the tenant's `production_loss` events the lines cite, by event id: the shortfall (event
 * quantity) times Σ the loss weights of its split — Task 13: recovery shares offset the losses, so the gross
 * loss (Σ loss shares) may exceed the shortfall and is the cap of each kind's claims.
 */
export async function declaredShortfallsOf(
  manager: EntityManager,
  tenantId: string,
  lines: readonly ReconciliationLine[],
): Promise<Map<string, Dec>> {
  const ids = [
    ...new Set(lines.flatMap((l) => l.evidence.map((e) => e.eventId))),
  ];
  if (ids.length === 0) return new Map();
  const rows = await manager.query<
    Array<{ id: string; quantity: string; reason_weights: unknown }>
  >(
    `SELECT "id", "quantity"::text AS "quantity", "reason_weights" FROM "production_events"
      WHERE "tenant_id" = $1 AND "id" = ANY($2::uuid[]) AND "physical_type" = 'production_loss' AND "quantity" IS NOT NULL`,
    [tenantId, ids],
  );
  return new Map(
    rows.flatMap((r): Array<[string, Dec]> => {
      const shortfall = toDec(r.quantity);
      if (!shortfall) return [];
      const weights = storedReasonWeights(r.reason_weights);
      return [[r.id, shortfall.mul(lossWeightTotal(weights))]];
    }),
  );
}
