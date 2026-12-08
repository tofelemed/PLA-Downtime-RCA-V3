/**
 * The October journey days of HDPE-TRAIN (owner, 8 Dec 2026): re-seeds 28 and 29 Oct, which the P4 4.11b re-seed
 * wiped, through the MQTT gateway path the test weeks use, on top of `seed-marun-train.ts` and `seed-test-weeks.ts`.
 * 28 Oct is the worked downtime journey, 29 Oct the declared day 240 / 208 / 32 certified at revision 2
 * (`docs/DEMO_GUIDE_PLA_AND_DOWNTIME_JOURNEYS.md`). Re-runnable: each people step keeps what it finds.
 *
 *   MARUN_TRAIN_PASSWORD='…' PROACT_API_URL=http://127.0.0.1:4004 MARUN_TRAIN_MQTT_URL=mqtt://127.0.0.1:1884 \
 *   npx ts-node scripts/marun-train/seed-journey-days.ts --dev-db [--only setup|oct28|oct29]
 *
 * Env as `seed-test-weeks.ts` (the password is never printed). The targets guard (A35) refuses the dev API and the dev
 * broker unless `--dev-db`.
 */
import { parseCliArgs, stringFlag } from '../../src/common/cli/cli-args';
import { ensurePlant } from './step-admin';
import { openJourney } from './journey-days/journey-context';
import {
  JourneyStep,
  OCT_28_STEPS,
  OCT_29_STEPS,
  SETUP_STEPS,
} from './journey-days/journey-steps';
import { publisherSettings } from './test-weeks/publisher';
import { assertThrowawayTargets } from './test-weeks/targets';
import { TrainContext } from './train-context';

const MIN_PASSWORD_LENGTH = 12;
const RATE = 50;

const GROUPS: Readonly<Record<string, ReadonlyArray<[string, JourneyStep]>>> = {
  setup: SETUP_STEPS,
  oct28: OCT_28_STEPS,
  oct29: OCT_29_STEPS,
};

function sharedPassword(): string {
  const password = process.env.MARUN_TRAIN_PASSWORD ?? '';
  if (password.length < MIN_PASSWORD_LENGTH)
    throw new Error(
      `MARUN_TRAIN_PASSWORD is required (at least ${MIN_PASSWORD_LENGTH} characters)`,
    );
  return password;
}

async function openContext(apiUrl: string): Promise<TrainContext> {
  const ctx = new TrainContext(
    apiUrl.replace(/\/+$/, '').replace(/\/api$/, ''),
    sharedPassword(),
    false,
  );
  if (!(await ensurePlant(ctx)))
    throw new Error('HDPE-TRAIN is missing: run db:seed-marun-train first');
  await ctx.loginPeople();
  return ctx;
}

function stepsOf(only: string | null): Array<[string, JourneyStep]> {
  if (only === null) return Object.values(GROUPS).flat();
  const group = GROUPS[only];
  if (!group)
    throw new Error(`--only must be one of ${Object.keys(GROUPS).join(', ')}`);
  return [...group];
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));
  const env = {
    apiUrl: process.env.PROACT_API_URL,
    mqttUrl: process.env.MARUN_TRAIN_MQTT_URL,
  };
  assertThrowawayTargets(env, args.flags['dev-db'] === true);
  const steps = stepsOf(stringFlag(args, 'only'));
  const settings = publisherSettings(RATE);
  const journey = await openJourney(await openContext(env.apiUrl ?? ''));
  for (const [name, step] of steps) {
    const started = Date.now();
    journey.ctx.logger.log(`step ${name} …`);
    await step(journey, settings);
    journey.ctx.logger.log(
      `step ${name} done in ${Math.round((Date.now() - started) / 1000)} s`,
    );
  }
  journey.ctx.tally.lines().forEach((line) => journey.ctx.logger.log(line));
  journey.ctx.logger.log(`${journey.ctx.requestCount()} API requests`);
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.stderr.write(`seed-journey-days failed: ${message}\n`);
  process.exit(1);
});
