import { strayComputedDrafts } from './step-cadence';

const row = (
  id: string,
  state: string,
  lossBasis: string,
  unitId: string | null = null,
) => ({
  id,
  unitId,
  state,
  policy: { lossBasis },
});

describe('HDPE-TRAIN loss accounting step (P4 review #6)', () => {
  it('finds the plant-wide computed drafts left by provisioning, nothing else', () => {
    const versions = [
      row('seeded', 'proposed', 'computed'),
      row('declared', 'proposed', 'declared'),
      row('approved', 'approved', 'computed'),
      row('unit', 'proposed', 'computed', 'u1'),
    ];
    expect(strayComputedDrafts(versions).map((v) => v.id)).toEqual(['seeded']);
  });
});
