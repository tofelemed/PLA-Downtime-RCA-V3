import { ROLES_KEY } from '../../auth/decorators/roles.decorator';
import { OpsReportsV2Controller } from './ops-reports-v2.controller';
import { ShiftNotesV2Controller } from './shift-notes-v2.controller';

/**
 * Owner D22 (14 Nov 2026, page 40 Ask 3): operators reach Reports with the Shift handover as their only report. The read
 * names no role (every reader of the unit, scope from the request context), so an operator is answered; adding a note
 * stays with the event writers.
 */
describe('shift handover readers (owner D22, page 40 Ask 3)', () => {
  const rolesOf = (target: object, method: string): unknown =>
    Reflect.getMetadata(
      ROLES_KEY,
      (target as Record<string, unknown>)[method],
    ) ?? Reflect.getMetadata(ROLES_KEY, target.constructor);

  it('GET /v2/reports/shift-handover names no role: every reader of the unit, operators included', () => {
    expect(
      rolesOf(OpsReportsV2Controller.prototype, 'shiftHandover'),
    ).toBeUndefined();
  });

  it('writing a handover note keeps its writers', () => {
    const methods = Object.getOwnPropertyNames(
      ShiftNotesV2Controller.prototype,
    ).filter((name) => name !== 'constructor');
    const written = methods
      .map((name) => rolesOf(ShiftNotesV2Controller.prototype, name))
      .filter((roles) => roles !== undefined);
    expect(written.length).toBeGreaterThan(0);
  });
});
