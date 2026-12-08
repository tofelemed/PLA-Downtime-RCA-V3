/**
 * P5 Task 5.1 (decision 20, N5, O1): moves HDPE-TRAIN's grade-change allowance to `loss` through the API — reza
 * (manager_approver) drafts a new `oee_policy` version per scope still on `planned` (the plant-wide version and every
 * unit's own override, P5 review M10), maryam (a second manager_approver) approves it. The version takes effect from the
 * approval instant (O1: the route has no `effectiveFrom`, and approval sets it), so approved days never restate.
 * Run only by Task 5.15 Step 6, on a throwaway stack or after the owner's go on the dev stack.
 *
 *   MARUN_TRAIN_PASSWORD='…' PROACT_API_URL=http://127.0.0.1:<throwaway port> \
 *     npx ts-node scripts/foundation/p5-hdpe-transition-loss.ts [--dry-run] [--dev-db] [--effective-from approval]
 *
 * Env: MARUN_TRAIN_PASSWORD (required, never printed), PROACT_API_URL (required). Port 4004 (the dev API) is
 * refused unless `--dev-db`.
 */
import { Logger } from '@nestjs/common';
import { parseCliArgs, stringFlag } from '../../src/common/cli/cli-args';
import { PLANT } from '../marun-train/train-catalog';
import { TrainContext } from '../marun-train/train-context';

type Allowance = 'planned' | 'loss';

export interface ScopeValue {
  /** null = the plant-wide version */
  unitId: string | null;
  value: Allowance;
}

export interface PlannedStep {
  unitId: string | null;
  author: 'reza';
  approver: 'maryam';
}

export interface ScriptArgs {
  dryRun: boolean;
  devDb: boolean;
  effectiveFrom: 'approval';
}

const DEV_API_PORT = '4004';
const MIN_PASSWORD_LENGTH = 12;
const NOTES =
  'Grade changes follow market demand and are not in the plan (owner decision 20): every grade change is transition loss, split within / over standard';

/** One draft per scope still on `planned`; the approver is never the author and never admin (N5). */
export function planSteps(current: readonly ScopeValue[]): PlannedStep[] {
  return current
    .filter((scope) => scope.value === 'planned')
    .map((scope) => ({
      unitId: scope.unitId,
      author: 'reza',
      approver: 'maryam',
    }));
}

export function parseArgs(argv: readonly string[]): ScriptArgs {
  const args = parseCliArgs(argv);
  const effectiveFrom = stringFlag(args, 'effective-from') ?? 'approval';
  if (effectiveFrom !== 'approval')
    throw new Error(
      'the loss version takes effect from the approval instant (O1); --effective-from accepts only "approval"',
    );
  return {
    dryRun: args.flags['dry-run'] === true,
    devDb: args.flags['dev-db'] === true,
    effectiveFrom,
  };
}

interface Row {
  id: string;
  code: string;
}

export interface AllowanceView {
  id: string;
  unitId: string | null;
  transitionAllowanceInPlan: Allowance;
  effectiveFrom: string;
}

function assertTarget(apiUrl: string | undefined, devDb: boolean): string {
  if (!apiUrl) throw new Error('PROACT_API_URL is not set');
  if (!devDb && new URL(apiUrl).port === DEV_API_PORT)
    throw new Error(
      `PROACT_API_URL names the dev API port ${DEV_API_PORT}; use a throwaway stack or --dev-db after the owner's go`,
    );
  return apiUrl.replace(/\/+$/, '').replace(/\/api$/, '');
}

function sharedPassword(): string {
  const password = process.env.MARUN_TRAIN_PASSWORD ?? '';
  if (password.length < MIN_PASSWORD_LENGTH)
    throw new Error(
      `MARUN_TRAIN_PASSWORD is required (at least ${MIN_PASSWORD_LENGTH} characters)`,
    );
  return password;
}

async function openPlant(ctx: TrainContext): Promise<string[]> {
  const home = ctx.homeAdmin();
  await home.login();
  // the home session has no plant yet, so its list answers for the admin's home tenant: read one page, unchecked
  const page = await home.get<{ items: Row[] }>('/v2/tenants?limit=200');
  const plant = page.items.find((p) => p.code === PLANT.code);
  if (!plant) throw new Error(`${PLANT.code} is missing`);
  await ctx.openAdmin(plant.id);
  await ctx.loginPeople();
  const units = await ctx.admin().listAll<Row>('/v2/units');
  return units.map((u) => u.id);
}

/**
 * The plant-wide version plus every unit's own override (`current?unitId=` answers the unit's own version, else the
 * plant one it inherits). P5 review M10: not only Extruder1.
 */
export function scopesOf(
  plant: AllowanceView,
  unitIds: readonly string[],
  views: readonly AllowanceView[],
): ScopeValue[] {
  const own = unitIds.flatMap((unitId) => {
    const view = views.find((v) => v.unitId === unitId);
    return view ? [{ unitId, value: view.transitionAllowanceInPlan }] : [];
  });
  return [{ unitId: null, value: plant.transitionAllowanceInPlan }, ...own];
}

async function currentScopes(
  ctx: TrainContext,
  unitIds: readonly string[],
): Promise<ScopeValue[]> {
  const path = '/v2/transition-allowance-policies/current';
  const plant = await ctx.admin().get<AllowanceView>(path);
  const views: AllowanceView[] = [];
  for (const unitId of unitIds) {
    views.push(
      await ctx.admin().get<AllowanceView>(`${path}?unitId=${unitId}`),
    );
  }
  return scopesOf(plant, unitIds, views);
}

async function applyStep(ctx: TrainContext, step: PlannedStep): Promise<void> {
  const body = {
    ...(step.unitId ? { unitId: step.unitId } : {}),
    transitionAllowanceInPlan: 'loss',
    notes: NOTES,
  };
  const label = `transition loss ${step.unitId ?? 'plant'}`;
  const draft = await ctx
    .as(step.author)
    .post<{ id: string }>('/v2/transition-allowance-policies', body, label);
  await ctx
    .as(step.approver)
    .post(`/v2/policy-versions/${draft.id}/approve`, {}, `approve ${label}`);
  const query = step.unitId ? `?unitId=${step.unitId}` : '';
  const now = await ctx
    .admin()
    .get<AllowanceView>(`/v2/transition-allowance-policies/current${query}`);
  ctx.logger.log(
    `${label}: version ${now.id} ${now.transitionAllowanceInPlan}, effectiveFrom ${now.effectiveFrom}`,
  );
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const baseUrl = assertTarget(process.env.PROACT_API_URL, args.devDb);
  const ctx = new TrainContext(baseUrl, sharedPassword(), args.dryRun);
  const unitIds = await openPlant(ctx);
  const steps = planSteps(await currentScopes(ctx, unitIds));
  for (const step of steps) {
    ctx.logger.log(
      `scope ${step.unitId ?? 'plant'}: ${step.author} drafts loss, ${step.approver} approves`,
    );
    if (!args.dryRun) await applyStep(ctx, step);
  }
  if (steps.length === 0) ctx.logger.log('every scope already books loss');
}

if (require.main === module) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    new Logger('P5TransitionLoss').error(message);
    process.exit(1);
  });
}
