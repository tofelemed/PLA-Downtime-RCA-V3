import { resolveOpenExceptions } from '../exceptions/exception-store';
import { quarantinesOf } from './normalization.service';

/** P3 3.4: an applied record may keep several linked rows open (unknown equipment and unknown reason of one stop). */
describe('linked quarantines', () => {
  it('a quarantined record parks its one row', () => {
    expect(
      quarantinesOf({
        status: 'quarantined',
        outcome: 'unmapped',
        errorCode: 'unknown_unit',
        detail: { delivered: 'EXT1' },
      }),
    ).toEqual([{ errorCode: 'unknown_unit', detail: { delivered: 'EXT1' } }]);
  });

  it('an applied record parks every linked row, each with its event', () => {
    expect(
      quarantinesOf({
        status: 'applied',
        outcome: 'created',
        canonicalEventId: 'e-1',
        quarantines: [
          { errorCode: 'unknown_equipment', detail: { delivered: 'EXT1-XX' } },
          { errorCode: 'unknown_code', detail: { delivered: 'PROC-KILL' } },
        ],
      }),
    ).toEqual([
      {
        errorCode: 'unknown_equipment',
        detail: { delivered: 'EXT1-XX', canonicalEventId: 'e-1' },
      },
      {
        errorCode: 'unknown_code',
        detail: { delivered: 'PROC-KILL', canonicalEventId: 'e-1' },
      },
    ]);
  });

  it('an applied record without linked rows parks nothing', () => {
    expect(
      quarantinesOf({
        status: 'applied',
        outcome: 'updated',
        canonicalEventId: 'e-1',
      }),
    ).toEqual([]);
  });

  it('resolving the open rows of an object keeps every linked code open', async () => {
    const query = jest.fn().mockResolvedValue([[{ id: 'x' }], 1]);
    const resolved = await resolveOpenExceptions(
      { query } as never,
      { tenantId: 't', connectionId: 'c', sourceObjectId: 'downtime:X' },
      { rawId: 'raw-1', replayRunId: null, outcome: 'created' },
      ['unknown_equipment', 'unknown_code'],
    );
    expect(resolved).toBe(1);
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain(`"error_code"::text <> ALL($6::text[])`);
    expect(params[5]).toEqual(['unknown_equipment', 'unknown_code']);
  });

  it('with nothing to keep every open row is resolved', async () => {
    const query = jest.fn().mockResolvedValue([[], 0]);
    await resolveOpenExceptions(
      { query } as never,
      { tenantId: 't', connectionId: 'c', sourceObjectId: 'downtime:X' },
      { rawId: 'raw-1', replayRunId: null, outcome: 'created' },
    );
    expect((query.mock.calls[0] as [string, unknown[]])[1][5]).toEqual([]);
  });
});
