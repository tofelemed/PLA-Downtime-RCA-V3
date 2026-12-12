import {
  mappingEffectiveFrom,
  overlappingConnections,
} from './integration-supersede';

const mqtt = (
  displayName: string,
  isActive: boolean,
  endpointConfig: Record<string, unknown>,
) => ({
  id: displayName,
  displayName,
  isActive,
  rowVersion: 1,
  endpointConfig,
});

describe('integration supersede on an existing plant (4.11b)', () => {
  it('lists the other active MQTT connections whose subscription topics read the gateway topics', () => {
    const rows = [
      mqtt('HDPE-TRAIN MQTT gateway', true, {
        mqtt: { topics: ['proact/marun/hdpe/#'] },
      }),
      mqtt('Marun OT gateway copy', true, {
        mqtt: { topics: ['proact/marun/hdpe/pla'] },
      }),
      mqtt('Inactive gateway copy', false, {
        mqtt: { topics: ['proact/marun/hdpe/downtime'] },
      }),
      mqtt('Extruder1 MQTT measurements', true, {
        mqtt: {
          topics: ['proact/v1/HDPE/Polymer/Line1/Extruder1/measurements/#'],
        },
      }),
      mqtt('Wildcard', true, { mqtt: { topics: ['proact/#'] } }),
    ];
    expect(
      overlappingConnections(rows, 'HDPE-TRAIN MQTT gateway').map(
        (row) => row.displayName,
      ),
    ).toEqual(['Marun OT gateway copy', 'Wildcard']);
  });

  it('a next version starts at commissioning, or a minute after the latest version in force', () => {
    const from = '2026-10-17T02:00:00.000Z';
    expect(mappingEffectiveFrom([], from)).toBe(from);
    expect(
      mappingEffectiveFrom(
        [
          { effectiveFrom: '2026-10-17T02:00:00.000Z' },
          { effectiveFrom: '2026-10-01T00:00:00.000Z' },
        ],
        from,
      ),
    ).toBe('2026-10-17T02:01:00.000Z');
    expect(
      mappingEffectiveFrom(
        [{ effectiveFrom: '2026-10-01T00:00:00.000Z' }],
        from,
      ),
    ).toBe(from);
  });
});
