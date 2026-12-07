import { reasonCodeUsableAt } from './reason-code-usable';

const at = new Date('2026-11-03T04:30:00Z'); // 08:00 Tehran, 3 Nov

const code = (
  patch: Partial<Parameters<typeof reasonCodeUsableAt>[0]>,
): Parameters<typeof reasonCodeUsableAt>[0] => ({
  isActive: true,
  effectiveFrom: new Date('2026-10-01T00:00:00Z'),
  effectiveTo: null,
  updatedAt: new Date('2026-10-01T00:00:00Z'),
  ...patch,
});

describe('reasonCodeUsableAt (7.6, D11)', () => {
  it('active, effective, leaf → usable; each failing rule names itself (D11)', () => {
    expect(reasonCodeUsableAt(code({}), at, false)).toBeNull();
    expect(reasonCodeUsableAt(code({ isActive: false }), at, false)).toBe(
      'retired',
    );
    expect(
      reasonCodeUsableAt(
        code({ effectiveFrom: new Date('2026-12-01T00:00:00Z') }),
        at,
        false,
      ),
    ).toBe('not_yet_effective');
    expect(
      reasonCodeUsableAt(
        code({ effectiveTo: new Date('2026-11-01T00:00:00Z') }),
        at,
        false,
      ),
    ).toBe('retired');
    expect(reasonCodeUsableAt(code({}), at, true)).toBe('not_leaf');
  });

  it('validity is half-open: usable from effectiveFrom, retired at effectiveTo', () => {
    expect(
      reasonCodeUsableAt(code({ effectiveFrom: at }), at, false),
    ).toBeNull();
    expect(reasonCodeUsableAt(code({ effectiveTo: at }), at, false)).toBe(
      'retired',
    );
    expect(
      reasonCodeUsableAt(code({ effectiveFrom: null }), at, false),
    ).toBeNull();
  });
});
