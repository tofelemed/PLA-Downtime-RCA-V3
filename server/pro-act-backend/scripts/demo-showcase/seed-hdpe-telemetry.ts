/**
 * Demo MQTT snapshot on the contract 1.0 gateway feed, in engineering units, one sample a minute from 06:00 plant
 * time: unit100's pellet totaliser (t) and run state, unit200's pellet rate (t/h, bound here with its rate bands),
 * a gateway heartbeat and unit100's closed die-pressure stop.
 */
import { setTimeout as sleep } from 'timers/promises';
import {
  closedStop,
  gatewayHeartbeat,
  GatewayMessage,
  gatewayNamespaceOf,
  GatewayNamespace,
  GatewaySample,
  measurementBatches,
} from '../demo-mqtt/demo-gateway-plan';
import { SIM_SIGNALS } from '../demo-mqtt/demo-mqtt-plan';
import { publishGatewayMessages } from './gateway-publisher';
import { ShowcaseContext } from './showcase-context';
import { iso } from './showcase-window';

const RATE_KEY = 'DEMO-HDPE-unit200-pellet-rate';
const MINUTE = 60_000;
const SNAPSHOT_MINUTES = 125;
const [TOTALISER, RUN_STATE] = SIM_SIGNALS.map((signal) => signal.sourceKey);

interface UnitRow {
  id: string;
  code: string;
}

async function unitOf(ctx: ShowcaseContext, key: string): Promise<UnitRow> {
  const id = ctx.ids.units.get(key);
  if (!id) throw new Error(`HDPE telemetry needs the showcase unit ${key}`);
  const units = await ctx.as('managers', 0).listAll<UnitRow>('/v2/units');
  const unit = units.find((row) => row.id === id);
  if (!unit) throw new Error(`HDPE telemetry: unit ${key} (${id}) not listed`);
  return unit;
}

async function rateMapping(
  ctx: ShowcaseContext,
  unitId: string,
  signalId: string,
): Promise<void> {
  const manager = ctx.as('managers', 0);
  const mappings = await manager.listAll<{ signalId: string }>(
    '/v2/unit-state-mappings',
    { unitId },
  );
  if (mappings.some((row) => row.signalId === signalId)) return;
  await manager.post(
    '/v2/unit-state-mappings',
    {
      unitId,
      signalId,
      rules: [],
      expectedIntervalSeconds: 60,
      jitterSeconds: 2,
      staleAfterIntervals: 3,
      isHeartbeat: true,
      effectiveFrom: iso(ctx.window.from),
      thresholds: {
        stopBelow: 0.5,
        reducedBelow: 22.4,
        hysteresis: 0.3,
        ratedValue: 28,
      },
      notes:
        'Demo: Extruder2 rate bands; reduced rate below 80% of 28 t/h; stop below 0.5 t/h',
    },
    'HDPE analog mapping',
  );
}

/** unit200's rate signal on the gateway connection (the point `RATE_KEY`) and its rate-band mapping. */
async function rateSignal(
  ctx: ShowcaseContext,
  connectionId: string,
  unit: UnitRow,
  namespace: GatewayNamespace,
): Promise<string> {
  const manager = ctx.as('managers', 0);
  const signals = await manager.listAll<{ id: string; sourceKey: string }>(
    '/v2/signals',
    { unitId: unit.id, connectionId },
  );
  const signal =
    signals.find((row) => row.sourceKey === RATE_KEY) ??
    (await manager.post<{ id: string }>(
      '/v2/signals',
      {
        connectionId,
        unitId: unit.id,
        sourceKey: RATE_KEY,
        name: 'Demo: Extruder2 pellet production rate',
        sourcePath: `${namespace.topicPrefix}/measurement/${unit.code}`,
        semanticType: 'rate',
        canonicalUom: 't/h',
        rateTimebase: 'h',
        interpolation: 'step',
        expectedMin: '0',
        expectedMax: '30',
        cadenceSeconds: 60,
        maxGapSeconds: 180,
        isAuthority: false,
        effectiveFrom: iso(ctx.window.from),
      },
      'HDPE rate signal',
    ));
  await rateMapping(ctx, unit.id, signal.id);
  return signal.id;
}

/** The snapshot's minute samples: stopped 60–80 min, reduced 30–60 min; a 28.8 t/h finish adds 0.48 t a minute. */
function snapshotSamples(start: number): {
  extruder1: GatewaySample[];
  extruder2: GatewaySample[];
} {
  const extruder1: GatewaySample[] = [];
  const extruder2: GatewaySample[] = [];
  let counter = 12345;
  for (let minute = 0; minute <= SNAPSHOT_MINUTES; minute += 1) {
    const stopped = minute >= 60 && minute < 80;
    const reduced = minute >= 30 && minute < 60;
    const at = start + minute * MINUTE;
    if (minute > 0 && !(minute > 60 && minute <= 80)) counter += 0.48;
    extruder1.push({
      point: TOTALISER,
      value: Number(counter.toFixed(3)),
      uom: 't',
      at,
    });
    extruder1.push({
      point: RUN_STATE,
      value: stopped ? 'STOP' : 'RUN',
      uom: null,
      at,
    });
    extruder2.push({
      point: RATE_KEY,
      value: stopped ? 0 : reduced ? 21 : 28,
      uom: 't/h',
      at,
    });
  }
  return { extruder1, extruder2 };
}

function snapshotMessages(
  ctx: ShowcaseContext,
  namespace: GatewayNamespace,
  codes: { extruder1: string; extruder2: string },
): GatewayMessage[] {
  const start = ctx.window.today;
  const published = start + (SNAPSHOT_MINUTES + 1) * MINUTE;
  const samples = snapshotSamples(start);
  return [
    gatewayHeartbeat(namespace, `demo-${iso(start).slice(0, 10)}`, published),
    ...measurementBatches(
      namespace,
      codes.extruder1,
      samples.extruder1,
      published,
    ),
    ...measurementBatches(
      namespace,
      codes.extruder2,
      samples.extruder2,
      published,
    ),
    closedStop(
      namespace,
      {
        unitCode: codes.extruder1,
        productionDate: iso(start).slice(0, 10),
        start: start + 60 * MINUTE,
        end: start + 80 * MINUTE,
        reasonCode: 'MECH-DIE',
        description:
          'Demo: die pressure trip; screen pack cleaned and line restarted',
      },
      published,
    ),
  ];
}

export async function seedHdpeTelemetry(
  ctx: ShowcaseContext,
  connectionId: string,
): Promise<void> {
  if (ctx.dryRun) return;
  // The completed morning snapshot cannot contain future source timestamps.
  if (ctx.window.now < ctx.window.today + (SNAPSHOT_MINUTES + 1) * MINUTE) {
    ctx.logger.warn('Demo telemetry snapshot deferred until 08:06 plant time');
    return;
  }
  const namespace = gatewayNamespaceOf(ctx.tenantId);
  const [extruder1, extruder2] = await Promise.all([
    unitOf(ctx, 'EXT1'),
    unitOf(ctx, 'EXT2'),
  ]);
  const signalId = await rateSignal(ctx, connectionId, extruder2, namespace);
  await publishGatewayMessages(
    snapshotMessages(ctx, namespace, {
      extruder1: extruder1.code,
      extruder2: extruder2.code,
    }),
  );
  const window = {
    from: iso(ctx.window.today),
    to: iso(ctx.window.today + SNAPSHOT_MINUTES * MINUTE),
  };
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const preview = await ctx.as('managers', 0).post<{
      result: { quantity?: string | null };
      samples: unknown[];
    }>(`/v2/signals/${signalId}/preview`, window, 'HDPE telemetry preview');
    if (
      preview.samples.length >= SNAPSHOT_MINUTES &&
      Number(preview.result.quantity) === 45.5
    ) {
      ctx.tally.add(
        'HDPE MQTT snapshot',
        378,
        0,
        `${extruder2.code} integrated quantity ${preview.result.quantity} t`,
      );
      return;
    }
    await sleep(1000);
  }
  throw new Error(
    'HDPE MQTT snapshot was not visible in the signal preview within 30 seconds',
  );
}
