import { isInForceAt, mappingVersionsInForce } from './version-in-force';

const AT = new Date('2026-11-14T08:00:00Z');
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** X-4 (owner D24, page 50 Ask 50.2): the server marks the version in force; the screen never works it out. */
describe('version in force', () => {
  describe('isInForceAt', () => {
    it('holds inside the half-open validity [from, to)', () => {
      expect(isInForceAt(day('2026-11-01'), null, AT)).toBe(true);
      expect(isInForceAt(day('2026-11-01'), day('2026-11-20'), AT)).toBe(true);
    });

    it('does not hold before the start, at the end or after it', () => {
      expect(isInForceAt(day('2026-11-20'), null, AT)).toBe(false);
      expect(isInForceAt(day('2026-11-01'), AT, AT)).toBe(false);
      expect(isInForceAt(day('2026-11-01'), day('2026-11-02'), AT)).toBe(false);
    });
  });

  describe('mappingVersionsInForce', () => {
    const row = (
      id: string,
      ruleKind: string,
      version: number,
      from: string,
      to: string | null = null,
    ) => ({
      id,
      ruleKind,
      sourceCodeId: 'reason-1',
      version,
      effectiveFrom: day(from),
      effectiveTo: to ? day(to) : null,
    });

    it('marks the highest started version of each mapping, never an earlier one', () => {
      const rows = [
        row('oee-1', 'reason_to_oee', 1, '2026-10-01'),
        row('oee-2', 'reason_to_oee', 2, '2026-11-01'),
        row('class-1', 'reason_to_schedule_class', 1, '2026-10-01'),
      ];
      expect([...mappingVersionsInForce(rows, AT)].sort()).toEqual([
        'class-1',
        'oee-2',
      ]);
    });

    it('leaves a version that starts later out, so the started one stays in force', () => {
      const rows = [
        row('oee-1', 'reason_to_oee', 1, '2026-10-01'),
        row('oee-2', 'reason_to_oee', 2, '2026-12-01'),
      ];
      expect([...mappingVersionsInForce(rows, AT)]).toEqual(['oee-1']);
    });

    it('marks nothing when the latest started version has ended', () => {
      const rows = [
        row('oee-1', 'reason_to_oee', 1, '2026-10-01', '2026-11-01'),
      ];
      expect(mappingVersionsInForce(rows, AT).size).toBe(0);
    });

    it('keeps the mappings of two reason codes apart', () => {
      const rows = [
        row('a-1', 'reason_to_oee', 1, '2026-10-01'),
        {
          ...row('b-1', 'reason_to_oee', 1, '2026-10-01'),
          sourceCodeId: 'reason-2',
        },
      ];
      expect(mappingVersionsInForce(rows, AT).size).toBe(2);
    });
  });
});
