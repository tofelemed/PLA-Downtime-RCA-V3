import { metricsRegistry } from '../../../../../common/metrics/metrics';
import { recordGatewayPersist } from './gateway-metrics';

describe('gateway intake metrics (P3 3.7, I15)', () => {
  it('counts receipts, quarantines and delivery lag per message type', async () => {
    recordGatewayPersist({
      connectionId: 'c1',
      messageType: 'pla_declared',
      status: 'accepted',
      publishedAt: new Date('2026-11-03T14:42:10Z'),
      receivedAt: new Date('2026-11-03T14:42:12Z'),
    });
    expect(
      await metricsRegistry.getSingleMetricAsString(
        'mqtt_messages_received_total',
      ),
    ).toContain(
      'mqtt_messages_received_total{connection_id="c1",message_type="pla_declared"} 1',
    );
    expect(
      await metricsRegistry.getSingleMetricAsString(
        'mqtt_delivery_lag_seconds',
      ),
    ).toContain('le="5",message_type="pla_declared"} 1');
  });

  it('counts a decode quarantine by code, stale as out of order, conflict as an order conflict, repeats as duplicates', async () => {
    const base = { connectionId: 'c2', receivedAt: new Date() };
    recordGatewayPersist({
      ...base,
      messageType: null,
      status: 'quarantined',
      code: 'SCHEMA_INVALID',
    });
    recordGatewayPersist({
      ...base,
      messageType: 'downtime_stop',
      status: 'stale',
    });
    recordGatewayPersist({
      ...base,
      messageType: 'downtime_stop',
      status: 'conflict',
    });
    recordGatewayPersist({
      ...base,
      messageType: 'downtime_stop',
      status: 'duplicate',
    });
    recordGatewayPersist({
      ...base,
      messageType: 'downtime_stop',
      status: 'duplicate_content',
    });
    const text = async (name: string) =>
      metricsRegistry.getSingleMetricAsString(name);
    expect(await text('mqtt_messages_quarantined_total')).toContain(
      'mqtt_messages_quarantined_total{connection_id="c2",code="SCHEMA_INVALID"} 1',
    );
    expect(await text('mqtt_out_of_order_total')).toContain(
      'mqtt_out_of_order_total{connection_id="c2"} 1',
    );
    expect(await text('mqtt_order_conflicts_total')).toContain(
      'mqtt_order_conflicts_total{connection_id="c2"} 1',
    );
    expect(await text('mqtt_duplicates_total')).toContain(
      'mqtt_duplicates_total{connection_id="c2"} 2',
    );
    expect(await text('mqtt_messages_received_total')).toContain(
      'mqtt_messages_received_total{connection_id="c2",message_type="unknown"} 1',
    );
  });
});
