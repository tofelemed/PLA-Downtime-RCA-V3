/**
 * P4 4.11a: two weeks of HDPE test data (1–14 Nov 2026) for HDPE-TRAIN through the MQTT intake, on top of the
 * configuration of `seed-marun-train.ts` (DECISIONS "2026-11-15 — Marun only" on the corrected 2 × 12 h clock, F8).
 * Steps in order: materialise the window's periods (A25) → publish Extruder1's totaliser, the stops and the shift /
 * day PLA → wait for the intake → omid's bagging stops → each weigher-fault day per day (sara asks from the review
 * item, reza approves) → leila codes the declared losses, shirin verifies → recalculate → submit / approve / certify
 * → lots → investigations. Run only by Task 4.11b, after the owner's go.
 *
 *   MARUN_TRAIN_PASSWORD='…' PROACT_API_URL=http://127.0.0.1:<throwaway port> \
 *   MARUN_TRAIN_MQTT_URL=mqtt://127.0.0.1:<throwaway port> npx ts-node scripts/marun-train/seed-test-weeks.ts [--dev-db] [--rate 50]
 *
 * Env: MARUN_TRAIN_PASSWORD (required, never printed), PROACT_API_URL (required), MARUN_TRAIN_MQTT_URL (required) and
 * optional MARUN_TRAIN_MQTT_USER / _PASSWORD. The targets guard (A35) refuses the dev API and the dev broker unless
 * `--dev-db` (4.11b Step 6 only), before any request or publish.
 */
import { parseCliArgs, stringFlag } from '../../src/common/cli/cli-args';
import { ensurePlant } from './step-admin';
import {
  accountFaultDays,
  codeDeclaredLosses,
  recordBagStops,
  verifyStops,
} from './test-weeks/week-coding';
import {
  materializeWindow,
  publishWeeks,
  waitForIntake,
} from './test-weeks/week-intake';
import { recordInvestigations, recordLots } from './test-weeks/week-records';
import {
  certifyDays,
  recomputeWindow,
  submitAndApprove,
} from './test-weeks/week-workflow';
import { publisherSettings } from './test-weeks/publisher';
import { assertThrowawayTargets } from './test-weeks/targets';
import { resolveIds, Week } from './test-weeks/week-context';
import { TrainContext } from './train-context';

const MIN_PASSWORD_LENGTH = 12;
const DEFAULT_RATE = 50;

const STEPS: ReadonlyArray<[string, (week: Week) => Promise<void>]> = [
  ['bagging stops', recordBagStops],
  ['weigher-fault days per day', accountFaultDays],
  ['declared-loss coding', codeDeclaredLosses],
  ['stop verification', verifyStops],
  ['recalculation', recomputeWindow],
  ['submit and approve', submitAndApprove],
  ['day certification', certifyDays],
  ['lots', recordLots],
  ['investigations', recordInvestigations],
];

function sharedPassword(): string {
  const password = process.env.MARUN_TRAIN_PASSWORD ?? '';
  if (password.length < MIN_PASSWORD_LENGTH)
    throw new Error(
      `MARUN_TRAIN_PASSWORD is required (at least ${MIN_PASSWORD_LENGTH} characters)`,
    );
  return password;
}

function rateOf(value: string | null): number {
  const rate = value === null ? DEFAULT_RATE : Number(value);
  if (!Number.isFinite(rate) || rate <= 0 || rate > 500)
    throw new Error('--rate must be 1..500 messages per second');
  return rate;
}

async function openWeek(apiUrl: string): Promise<Week> {
  const ctx = new TrainContext(
    apiUrl.replace(/\/+$/, '').replace(/\/api$/, ''),
    sharedPassword(),
    false,
  );
  if (!(await ensurePlant(ctx)))
    throw new Error('HDPE-TRAIN is missing: run db:seed-marun-train first');
  await ctx.loginPeople();
  return { ctx, ids: await resolveIds(ctx) };
}

async function runStep(
  week: Week,
  name: string,
  step: (week: Week) => Promise<void>,
): Promise<void> {
  const started = Date.now();
  week.ctx.logger.log(`step ${name} …`);
  await step(week);
  week.ctx.logger.log(
    `step ${name} done in ${Math.round((Date.now() - started) / 1000)} s`,
  );
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));
  const env = {
    apiUrl: process.env.PROACT_API_URL,
    mqttUrl: process.env.MARUN_TRAIN_MQTT_URL,
  };
  assertThrowawayTargets(env, args.flags['dev-db'] === true);
  const settings = publisherSettings(rateOf(stringFlag(args, 'rate')));
  const week = await openWeek(env.apiUrl ?? '');
  await runStep(week, 'materialize', materializeWindow);
  await runStep(week, 'publish', (w) => publishWeeks(w, settings));
  await runStep(week, 'wait for the intake', waitForIntake);
  for (const [name, step] of STEPS) await runStep(week, name, step);
  week.ctx.tally.lines().forEach((line) => week.ctx.logger.log(line));
  week.ctx.logger.log(`${week.ctx.requestCount()} API requests`);
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.stderr.write(`seed-test-weeks failed: ${message}\n`);
  process.exit(1);
});
