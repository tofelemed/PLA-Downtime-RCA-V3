import { versionInForce } from './version-in-force';

const at = (iso: string) => new Date(iso);
const row = (patch: Partial<Parameters<typeof versionInForce>[0]> = {}) => ({
  state: 'approved',
  effectiveFrom: at('2026-10-17T02:30:00Z'),
  effectiveTo: null,
  ...patch,
});

describe('version in force (X-4, page 53 Ask 53.1)', () => {
  const now = at('2026-11-14T08:00:00Z');

  it('an approved version whose validity contains now is in force', () => {
    expect(versionInForce(row(), now)).toBe(true);
  });

  it('a draft, a retired version, a future one and an ended one are not', () => {
    expect(versionInForce(row({ state: 'draft' }), now)).toBe(false);
    expect(versionInForce(row({ state: 'retired' }), now)).toBe(false);
    expect(
      versionInForce(row({ effectiveFrom: at('2026-11-15T00:00:00Z') }), now),
    ).toBe(false);
    expect(versionInForce(row({ effectiveTo: now }), now)).toBe(false);
  });
});
