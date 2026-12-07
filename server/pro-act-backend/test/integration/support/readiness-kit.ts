import { EquipmentReadinessView } from '../../../src/v2/equipment-setup/readiness-v2.view';
import { plus } from './accounting-world';
import { A, ActualsWorld, MINUTE } from './actuals-world';

/** The readiness window of the equipment-setup specs: five minutes from A. */
export const READINESS_TO = plus(A, 5 * MINUTE);

/** Reads of `GET /v2/equipment-setup/readiness` for unit A1 × product P1 over the window, and plant policy rows. */
export function readinessKit(env: ActualsWorld) {
  const query = (extra: Record<string, string> = {}) =>
    new URLSearchParams({
      unitId: env.world.unitA1,
      productId: env.products.p1,
      from: A,
      to: READINESS_TO,
      connectionId: env.connections.mqtt,
      ...extra,
    }).toString();
  const read = async (extra: Record<string, string> = {}, token = env.admin) =>
    (
      await env
        .get(`equipment-setup/readiness?${query(extra)}`, token)
        .expect(200)
    ).body as EquipmentReadinessView;
  const item = (snapshot: EquipmentReadinessView, id: string) => {
    const found = snapshot.checks.find((row) => row.id === id);
    if (!found) throw new Error(`readiness check ${id} is missing`);
    return found;
  };
  /** A plant-wide version from A; `approvedBy` null with `approved` = a system row nobody signed off. */
  const policy = async (
    kind: string,
    body: object,
    approved = true,
    approvedBy: string | null = null,
  ) =>
    env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, scope_key, version, body, effective_from, approved_at, approved_by) VALUES ($1, 1, $2, 'tenant', (SELECT coalesce(max(version), 0) + 1 FROM accounting_policies WHERE tenant_id = $1 AND policy_kind = $2), $3, $4, $5, $6)`,
      [
        env.world.tenantA,
        kind,
        body,
        A,
        approved ? new Date(A) : null,
        approvedBy,
      ],
    );
  return { query, read, item, policy };
}

/** Readiness itself must never seed missing policies: the specs start from a plant without any. */
export async function startWithoutPolicies(env: ActualsWorld): Promise<void> {
  await env.start();
  await env.rows('DELETE FROM accounting_policies WHERE tenant_id = $1', [
    env.world.tenantA,
  ]);
}
