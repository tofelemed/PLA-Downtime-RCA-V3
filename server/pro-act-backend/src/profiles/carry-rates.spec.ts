import { carriedFields, RateRow, ratesToCarry } from './carry-rates';

// Extruder1 HD5502 v1 from 31 Oct 00:00 Tehran; v2 supersedes from 10 Nov 06:00 Tehran
const V1_FROM = new Date('2026-10-30T20:30:00Z');
const AT = new Date('2026-11-10T02:30:00Z');
/** 1 Dec 00:00 Tehran: an approved planning rate change on v1 */
const DEC1 = new Date('2026-11-30T20:30:00Z');
const OPEN = { from: AT, to: null };

const row = (kind: string, patch: Partial<RateRow> = {}): RateRow => ({
  kind,
  state: 'approved',
  effectiveFrom: V1_FROM,
  effectiveTo: null,
  ...patch,
});

const V1 = [row('planning'), row('sustained'), row('contribution_margin')];

describe('ratesToCarry (7.3a, P07)', () => {
  it('a target with no rates takes every approved source rate in force at its start', () => {
    expect(ratesToCarry(V1, [], OPEN).map((r) => r.kind)).toEqual([
      'planning',
      'sustained',
      'contribution_margin',
    ]);
  });

  it('a kind the target has in any state is kept: a drafted planning rate stays, the rest is carried', () => {
    const target = [row('planning', { state: 'draft', effectiveFrom: AT })];
    expect(ratesToCarry(V1, target, OPEN).map((r) => r.kind)).toEqual([
      'sustained',
      'contribution_margin',
    ]);
    const retired = [row('sustained', { state: 'retired' })];
    expect(ratesToCarry(V1, retired, OPEN).map((r) => r.kind)).toEqual([
      'planning',
      'contribution_margin',
    ]);
  });

  it('only approved rates within the new version are carried (half-open), in force at its start or starting later', () => {
    const source = [
      row('planning', { state: 'draft' }),
      row('sustained', { state: 'retired' }),
      row('budget', { effectiveTo: AT }),
      row('forecast', { effectiveFrom: new Date('2026-11-11T00:00:00Z') }),
      row('nameplate', { effectiveTo: new Date('2026-11-10T02:30:01Z') }),
    ];
    expect(ratesToCarry(source, [], OPEN).map((r) => r.kind)).toEqual([
      'nameplate',
      'forecast',
    ]);
    const bounded = { from: AT, to: new Date('2026-11-11T00:00:00Z') };
    expect(ratesToCarry(source, [], bounded).map((r) => r.kind)).toEqual([
      'nameplate',
    ]);
  });

  it('an approved future-dated change on the predecessor is carried too, in time order (P7 review M6)', () => {
    const source = [
      row('planning', { effectiveFrom: DEC1 }),
      row('planning', { effectiveTo: DEC1 }),
    ];
    expect(ratesToCarry(source, [], OPEN).map((r) => r.effectiveFrom)).toEqual([
      V1_FROM,
      DEC1,
    ]);
    expect(
      ratesToCarry(source, [], { from: AT, to: DEC1 }).map(
        (r) => r.effectiveFrom,
      ),
    ).toEqual([V1_FROM]);
  });
});

describe('carriedFields (P7 review M5)', () => {
  const NOW = new Date('2026-11-10T03:00:00Z');
  const V1_APPROVED = new Date('2026-10-30T21:00:00Z');
  const input = {
    to: { effectiveFrom: AT, effectiveTo: null },
    approvedBy: 'profile-approver',
    at: NOW,
  };

  it('a carried copy keeps the source creator, approver and approval time, not creator = approver', () => {
    const source = {
      ...row('planning'),
      createdBy: 'planner',
      approvedBy: 'rate-approver',
      approvedAt: V1_APPROVED,
    };
    expect(carriedFields(source, input)).toEqual({
      effectiveFrom: AT,
      effectiveTo: null,
      state: 'approved',
      createdBy: 'planner',
      approvedBy: 'rate-approver',
      approvedAt: V1_APPROVED,
      updatedBy: 'profile-approver',
    });
  });

  it('a future-dated source row keeps its own start; an earlier one starts with the new version (P7 review M6)', () => {
    const record = { createdBy: null, approvedBy: 'a', approvedAt: NOW };
    const future = { ...row('planning', { effectiveFrom: DEC1 }), ...record };
    expect(carriedFields(future, input)).toMatchObject({
      effectiveFrom: DEC1,
      effectiveTo: null,
    });
    const current = { ...row('planning', { effectiveTo: DEC1 }), ...record };
    expect(carriedFields(current, input)).toMatchObject({
      effectiveFrom: AT,
      effectiveTo: DEC1,
    });
  });

  it('a source row without an approval record takes the profile approver and the injected clock instant', () => {
    const source = {
      ...row('planning'),
      createdBy: null,
      approvedBy: null,
      approvedAt: null,
    };
    expect(carriedFields(source, input)).toMatchObject({
      createdBy: null,
      approvedBy: 'profile-approver',
      approvedAt: NOW,
    });
  });
});
