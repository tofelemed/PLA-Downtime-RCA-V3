import { CalendarMaterializerService } from '../../../src/calendar/calendar-materializer.service';
import { SitesService } from '../../../src/calendar/sites.service';
import { GatewayWorld } from './gateway-world';

/**
 * The HDPE-TRAIN site calendar of contract 1.0 for the gateway specs (preflight A05): Day 06:00–18:00 and Night
 * 18:00–06:00 Asia/Tehran (02:30Z–14:30Z / 14:30Z–02:30Z), operational day start 06:00, effective 2026-11-01, drafted
 * by `admin` and published by `approver`. The world's 3 × 8 h calendar has already materialised A/B/C instances for
 * November and a publish regenerates only from tomorrow, so 2026-11-01 … 2026-11-05 are materialised again for
 * Extruder1 and POLY1 with `replaceFrom '2026-11-01'`; the explicit window keeps the specs independent of the run
 * date. Test data only.
 */
export async function publishHdpeCalendar(world: GatewayWorld): Promise<void> {
  const created = await world
    .post('calendar-versions', {
      timezone: 'Asia/Tehran',
      operationalDayStart: '06:00',
      shiftTemplates: [
        { name: 'Day', startLocal: '06:00', endLocal: '18:00' },
        { name: 'Night', startLocal: '18:00', endLocal: '06:00' },
      ],
      effectiveFrom: '2026-11-01',
    })
    .expect(201);
  await world
    .post(
      `calendar-versions/${(created.body as { id: string }).id}/publish`,
      {},
      world.approver,
    )
    .expect(200);
  const site = await world.app
    .get(SitesService)
    .defaultSite(world.world.tenantA);
  await world.app.get(CalendarMaterializerService).materialize({
    site,
    unitIds: [world.extruder1, world.poly1],
    from: '2026-11-01',
    to: '2026-11-05',
    replaceFrom: '2026-11-01',
    actorId: null,
  });
}
