import { OUTPUT_EVENTS_SQL, toOutputEvent } from './output-event-rows';

const row = (sourceKind: string, connectionSourceType: string | null) => ({
  id: 'e1',
  canonical_id: null,
  row_version: 1,
  start_time: '2026-11-03T05:30:00Z',
  end_time: '2026-11-03T06:30:00Z',
  quantity: '28',
  rejects: null,
  quantity_uom: 't',
  stream_code: null,
  lot_code: null,
  source_kind: sourceKind,
  connection_source_type: connectionSourceType,
});

describe('output event rows (5.10, I04): each row carries its origin', () => {
  it('reads the delivering connection type beside the source kind', () => {
    expect(OUTPUT_EVENTS_SQL).toContain(
      'LEFT JOIN "integration_connections" c ON c."id" = e."source_connection_id"',
    );
    expect(OUTPUT_EVENTS_SQL).toContain(
      'c."source_type"::text AS "connection_source_type"',
    );
  });

  it('an MQTT connection gives mqtt, a PI connection or none gives pi, people-entered gives manual', () => {
    expect(
      [
        row('source', 'mqtt'),
        row('source', 'pi_web_api'),
        row('imported', null),
        row('manual', null),
      ].map((r) => toOutputEvent(r).origin),
    ).toEqual(['mqtt', 'pi', 'pi', 'manual']);
  });
});
