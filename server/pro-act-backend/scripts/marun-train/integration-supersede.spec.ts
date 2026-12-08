import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { SignalV2WriteDto } from '../../src/v2/signals/signal-v2.dto';
import {
  mappingEffectiveFrom,
  nonAuthorityVersion,
  overlappingConnections,
  staleAuthorities,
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
  it('lists the other active MQTT connections that read the gateway topics, by topic or by feed', () => {
    const rows = [
      mqtt('HDPE-TRAIN MQTT gateway', true, {
        mqtt: { topics: ['proact/marun/hdpe/#'] },
      }),
      mqtt('Marun OT feeds (UI e2e)', true, {
        mqtt: { topics: [] },
        payloadProfile: { feeds: [{ topic: 'proact/marun/hdpe/pla' }] },
      }),
      mqtt('E2E MQTT feeds', false, {
        payloadProfile: { feeds: [{ topic: 'proact/marun/hdpe/downtime' }] },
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
    ).toEqual(['Marun OT feeds (UI e2e)', 'Wildcard']);
  });

  it('a new state mapping starts at commissioning, or a minute after the latest version in force', () => {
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

describe('older authoritative signals (4.11b)', () => {
  const view = {
    id: 'old',
    connectionId: 'old-conn',
    name: 'EXT1-Throughput',
    sourceKey: 'EXT1-Throughput',
    sourceBinding: { webId: 'EXT1-Throughput' },
    unitId: 'ext1',
    assetId: null,
    productId: null,
    semanticType: 'counter',
    canonicalUom: 't',
    rateTimebase: 'h',
    interpolation: 'step',
    maxGapSeconds: 900,
    resetPolicy: 'none',
    rolloverModulus: null,
    expectedMin: null,
    expectedMax: null,
    qualityPolicy: { acceptUncertain: false },
    isAuthority: true,
    effectiveFrom: '2026-10-17T02:00:00.000Z',
    effectiveTo: null,
  };

  it('finds the current authoritative signals of the unit on other connections only', () => {
    const rows = [
      view,
      { ...view, id: 'gw', connectionId: 'gateway' },
      { ...view, id: 'ended', effectiveTo: '2026-10-18T00:00:00.000Z' },
      { ...view, id: 'plain', isAuthority: false },
      { ...view, id: 'other-unit', unitId: 'poly1' },
    ];
    expect(
      staleAuthorities(rows, { connectionId: 'gateway', unitId: 'ext1' }).map(
        (row) => row.id,
      ),
    ).toEqual(['old']);
  });

  it('their next version is not authoritative, starts a minute later and passes the signal DTO', () => {
    const ids = {
      connectionId: '00000000-0000-4000-8000-000000000001',
      unitId: '00000000-0000-4000-8000-000000000002',
    };
    const body = nonAuthorityVersion(
      { ...view, ...ids },
      '2026-10-17T02:00:00.000Z',
    );
    expect(body).toMatchObject({
      isAuthority: false,
      effectiveFrom: '2026-10-17T02:01:00.000Z',
      sourceKey: 'EXT1-Throughput',
      connectionId: ids.connectionId,
    });
    const errors = validateSync(plainToInstance(SignalV2WriteDto, body), {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toEqual([]);
  });
});
