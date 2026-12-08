import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { SourceAuthorityVersionDto } from '../../src/v2/source-authority/source-authority-v2.dto';
import { namesGatewayCounter, supersedingFrom } from './step-authority';
import {
  BACKDATE_INSTANTS,
  BACKDATE_REASON,
  SOURCE_AUTHORITY,
} from './train-catalog-setup';

const policy = (signalSourceKey: string) => ({
  primarySource: 'mqtt',
  measurementHierarchy: {
    entries: [{ rank: 1, source: 'mqtt', signalSourceKey }],
  },
});

describe('Marun source authority (4.11b)', () => {
  it('is kept only when the MQTT primary names the gateway totaliser, not an older signal key', () => {
    expect(namesGatewayCounter(policy('MRN.HDPE.EXT1.FQ1001.TOT'))).toBe(true);
    expect(namesGatewayCounter(policy('EXT1-Throughput'))).toBe(false);
    expect(
      namesGatewayCounter({
        primarySource: 'pi_counter',
        measurementHierarchy: { entries: [] },
      }),
    ).toBe(false);
  });

  it('the version the seeder posts passes the DTO (no retired primary_stale condition)', () => {
    const body = {
      unitId: '00000000-0000-4000-8000-000000000001',
      measurementHierarchy: SOURCE_AUTHORITY.measurementHierarchy,
      notes: SOURCE_AUTHORITY.notes,
      effectiveFrom: BACKDATE_INSTANTS.sourceAuthority,
      backdateReason: BACKDATE_REASON,
    };
    const errors = validateSync(
      plainToInstance(SourceAuthorityVersionDto, body),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.map((e) => e.property)).toEqual([]);
  });

  it('a superseding version starts a minute after the unit version in force; a first one at commissioning', () => {
    const from = BACKDATE_INSTANTS.sourceAuthority;
    expect(
      supersedingFrom(
        { unitId: null, effectiveFrom: '1970-01-01T00:00:00.000Z' },
        'u',
      ),
    ).toBe(from);
    expect(
      supersedingFrom(
        { unitId: 'u', effectiveFrom: '2026-10-17T02:00:00.000Z' },
        'u',
      ),
    ).toBe('2026-10-17T02:01:00.000Z');
  });
});
