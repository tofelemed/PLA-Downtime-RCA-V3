import type { ConnectionView } from '@/api/v2/types/integrations';

export const MQTT_CONNECTION: ConnectionView = {
  id: 'c1',
  sourceType: 'mqtt',
  displayName: 'Lab',
  endpointConfig: {
    mqtt: { brokerUrl: 'mqtt://mqtt:1883', protocolVersion: 5, username: 'lab', qos: 1, cleanStart: false, sessionExpirySeconds: 86400, keepaliveSeconds: 60, connectTimeoutSeconds: 30, reconnect: { minSeconds: 1, maxSeconds: 60 }, tls: { mode: 'system' }, topics: ['proact/marun/hdpe/#'], maxMessageBytes: 65536 },
    payloadProfile: { kind: 'gateway', schemaVersion: '1.0', topicPrefix: 'proact/marun/hdpe', eventIdPrefix: 'MRN-HDPE-', monitoring: { plaUnits: ['Extruder1'], plaDueMinutes: 30, confirmDueMinutes: 120 } },
  },
  hasSecret: true,
  effectiveClientId: 'proact-c1',
  capabilities: {},
  configVersion: 1,
  isActive: true,
  rowVersion: 1,
  createdAt: '2026-10-11T00:00:00Z',
  updatedAt: null,
};

/** A stored connection of a profile kind removed in P8 8.1c (contract-v1 feeds): parked, re-saved as a gateway. */
export const REMOVED_PROFILE_CONNECTION: ConnectionView = {
  ...MQTT_CONNECTION,
  id: 'c-removed',
  endpointConfig: {
    mqtt: { brokerUrl: 'mqtt://mqtt:1883', username: 'lab', topics: [] },
    payloadProfile: { kind: 'feeds', feeds: [{ topic: 'proact/marun/hdpe/downtime', purpose: 'downtime' }] },
  },
};
