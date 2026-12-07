import { BasisVersion, declaredThroughout } from './declared-window';

const at = (date: string) => new Date(`${date}T02:30:00Z`);
const version = (
  scope: BasisVersion['scope'],
  from: string,
  to: string | null,
  declared: boolean,
): BasisVersion => ({
  scope,
  from: at(from),
  to: to ? at(to) : null,
  declared,
});

describe('declared basis over a cadence range (P4 4.2a, decision 18)', () => {
  const range = { start: at('2027-03-20'), end: at('2027-03-28') };

  it('a plant-wide declared version in force throughout passes; nothing in force fails', () => {
    expect(
      declaredThroughout([version('tenant', '2027-01-01', null, true)], range),
    ).toBe(true);
    expect(declaredThroughout([], range)).toBe(false);
    expect(
      declaredThroughout([version('tenant', '2027-03-22', null, true)], range),
    ).toBe(false);
  });

  it('a computed version that starts inside the range fails (A13)', () => {
    expect(
      declaredThroughout(
        [
          version('tenant', '2027-01-01', '2027-03-25', true),
          version('tenant', '2027-03-25', null, false),
        ],
        range,
      ),
    ).toBe(false);
  });

  it('a unit override decides over the plant-wide version where both are in force', () => {
    expect(
      declaredThroughout(
        [
          version('tenant', '2027-01-01', null, true),
          version('unit', '2027-03-24', null, false),
        ],
        range,
      ),
    ).toBe(false);
    expect(
      declaredThroughout(
        [
          version('tenant', '2027-01-01', null, false),
          version('unit', '2027-03-01', null, true),
        ],
        range,
      ),
    ).toBe(true);
  });

  it('an open-ended range needs the declared version to stay open', () => {
    const open = { start: at('2027-03-20'), end: null };
    expect(
      declaredThroughout([version('tenant', '2027-01-01', null, true)], open),
    ).toBe(true);
    expect(
      declaredThroughout(
        [version('tenant', '2027-01-01', '2027-06-01', true)],
        open,
      ),
    ).toBe(false);
  });
});
