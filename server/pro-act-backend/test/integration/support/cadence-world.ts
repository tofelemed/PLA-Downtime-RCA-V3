import { randomUUID } from 'crypto';
import { signToken } from './test-app';
import { ActualsWorld } from './actuals-world';

/** A tenant-wide user of tenant A with only `role` (the plant-wide approver of a loss accounting version). */
async function tenantUser(world: ActualsWorld, role: string): Promise<string> {
  const userId = randomUUID();
  const tenantId = world.world.tenantA;
  await world.rows(
    `INSERT INTO users (id, name, email, password_hash, role, tenant_id) VALUES ($1, 'plant user', $2, 'x', 'Operator', $3)`,
    [userId, `${userId}@test.local`, tenantId],
  );
  await world.rows(
    `INSERT INTO user_scopes (tenant_id, user_id, scope_kind, scope_id, role, row_version) VALUES ($1, $2, 'tenant', $1, $3, 1)`,
    [tenantId, userId, role],
  );
  return signToken(world.app, { userId, tenantId, role });
}

/**
 * P4 4.1: drafts (as `admin`) and approves (as a plant-wide manager approver) a plant-wide declared
 * `loss_accounting` version of tenant A. With `effectiveFrom` it is a commissioning backdate: call it before
 * periods exist, as the backdate guard requires. Returns the version id. Test data only.
 */
export async function declaredPlant(
  world: ActualsWorld,
  effectiveFrom?: string,
): Promise<string> {
  const backdate = effectiveFrom
    ? {
        effectiveFrom,
        backdateReason:
          'commissioning: declared loss accounting since start-up',
      }
    : {};
  const draft = await world
    .post('loss-accounting/versions', {
      lossBasis: 'declared',
      targetSource: 'declared',
      ...backdate,
    })
    .expect(201);
  const id = (draft.body as { id: string }).id;
  const approver = await tenantUser(world, 'manager_approver');
  await world
    .post(`loss-accounting/versions/${id}/approve`, {}, approver)
    .expect(200);
  return id;
}
