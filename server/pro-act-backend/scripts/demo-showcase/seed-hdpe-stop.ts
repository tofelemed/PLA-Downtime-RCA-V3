/**
 * Demo MQTT snapshot on the gateway feed: unit100's closed die-pressure stop of this morning (20 min from 07:00 plant
 * time), in the flat OT format. No totaliser, run state or rate samples since the `measurement` topic was removed
 * (12 Dec 2026).
 */
import { closedStop, gatewayNamespaceOf } from '../demo-mqtt/demo-gateway-plan';
import { publishGatewayMessages } from './gateway-publisher';
import { ShowcaseContext } from './showcase-context';

const MINUTE = 60_000;
const STOP_START_MINUTE = 60;
const STOP_END_MINUTE = 80;

interface UnitRow {
  id: string;
  code: string;
}

async function unitCodeOf(ctx: ShowcaseContext, key: string): Promise<string> {
  const id = ctx.ids.units.get(key);
  if (!id) throw new Error(`HDPE stop needs the showcase unit ${key}`);
  const units = await ctx.as('managers', 0).listAll<UnitRow>('/v2/units');
  const unit = units.find((row) => row.id === id);
  if (!unit) throw new Error(`HDPE stop: unit ${key} (${id}) not listed`);
  return unit.code;
}

export async function seedHdpeStop(ctx: ShowcaseContext): Promise<void> {
  if (ctx.dryRun) return;
  const start = ctx.window.today + STOP_START_MINUTE * MINUTE;
  const end = ctx.window.today + STOP_END_MINUTE * MINUTE;
  // a closed stop cannot end in the future
  if (ctx.window.now < end) {
    ctx.logger.warn('Demo stop deferred until 07:20 plant time');
    return;
  }
  const unitCode = await unitCodeOf(ctx, 'EXT1');
  await publishGatewayMessages([
    closedStop(gatewayNamespaceOf(ctx.tenantId), {
      unitCode,
      start,
      end,
      reasonCode: 'MECH-DIE',
      description:
        'Demo: die pressure trip; screen pack cleaned and line restarted',
    }),
  ]);
  ctx.tally.add('HDPE MQTT stop', 1, 0, `${unitCode} die pressure trip`);
}
