import { EntityManager, EntityTarget, ObjectLiteral } from 'typeorm';
import { ChangeRow, ChangeSource, FieldSpec } from './change-types';

/**
 * A kind whose pending record has an approved / effective predecessor: the explicit link the workflow
 * stores (`basedOnId`, `supersedesVersionId`, `supersedesId`) or else the latest approved version of the
 * same family (the version key the approve command locks) that starts at or before the pending one.
 */
export interface FamilyKind {
  entity: EntityTarget<ObjectLiteral>;
  /** version family properties; empty = only the explicit link */
  family: readonly string[];
  /** SQL on alias `v` selecting approved versions */
  approved: string;
  /**
   * SQL on alias `v` selecting the versions in force at the instant `:asOf` (approved before it and not yet retired or
   * superseded): the predecessors of a decided record (UI review 42.5). Needed when `family` is not empty.
   */
  approvedAsOf?: string;
  /** property holding the effective start (default `effectiveFrom`) */
  effective?: string;
  /** property of the pending record linking its predecessor */
  link?: string;
  beforeLabel?: string;
  project?: (row: ObjectLiteral) => ChangeRow;
  /** adds values read from related records (one query for every row) */
  decorate?: (
    manager: EntityManager,
    tenantId: string,
    rows: ChangeRow[],
  ) => Promise<void>;
  specs:
    | FieldSpec[]
    | ((after: ChangeRow, before: ChangeRow | null) => FieldSpec[]);
  /**
   * the fields the inbox line may show (`ChangeSource.headlineKeys`), from the predecessor and the record's specs;
   * absent or undefined: any field
   */
  headlineKeys?: (
    before: ChangeRow | null,
    specs: readonly FieldSpec[],
  ) => readonly string[] | undefined;
}

const byIds = (
  manager: EntityManager,
  kind: FamilyKind,
  tenantId: string,
  ids: readonly string[],
) =>
  ids.length === 0
    ? Promise.resolve([] as ObjectLiteral[])
    : manager
        .createQueryBuilder(kind.entity, 'r')
        .where('r.tenantId = :tenantId', { tenantId })
        .andWhere('r.id IN (:...ids)', { ids })
        .getMany();

/**
 * How a record finds its family predecessors on alias `v`: the same family, approved, starting at or before it. A
 * pending record reads the versions approved now; a decided one (`asOf`, when it was decided) the versions in force
 * then, so a predecessor retired or superseded since still stands and a version approved later never does.
 */
export function predecessorJoin(
  kind: FamilyKind,
  asOf: string | null,
): { condition: string; parameters: Record<string, unknown> } {
  const effective = kind.effective ?? 'effectiveFrom';
  const same = kind.family
    .map((property) => `v.${property} IS NOT DISTINCT FROM d.${property}`)
    .join(' AND ');
  const approved = asOf ? (kind.approvedAsOf ?? kind.approved) : kind.approved;
  return {
    condition: `v.tenantId = d.tenantId AND v.id <> d.id AND ${same} AND ${approved} AND v.${effective} <= d.${effective}`,
    parameters: asOf ? { asOf } : {},
  };
}

/** Record id → predecessor id over the version family, one query for every record. */
async function familyPredecessors(
  manager: EntityManager,
  kind: FamilyKind,
  ids: { tenantId: string; ids: readonly string[]; asOf: string | null },
): Promise<Map<string, string>> {
  if (kind.family.length === 0 || ids.ids.length === 0) return new Map();
  const effective = kind.effective ?? 'effectiveFrom';
  const join = predecessorJoin(kind, ids.asOf);
  const rows = await manager
    .createQueryBuilder(kind.entity, 'd')
    .innerJoin(
      manager.connection.getMetadata(kind.entity).tablePath,
      'v',
      join.condition,
      join.parameters,
    )
    .select('d.id', 'pendingId')
    .addSelect('v.id', 'predecessorId')
    .where('d.tenantId = :tenantId', { tenantId: ids.tenantId })
    .andWhere('d.id IN (:...ids)', { ids: ids.ids })
    .distinctOn(['d.id'])
    .orderBy('d.id')
    .addOrderBy(`v.${effective}`, 'DESC')
    .getRawMany<{ pendingId: string; predecessorId: string }>();
  return new Map(rows.map((row) => [row.pendingId, row.predecessorId]));
}

const plain = (row: ObjectLiteral): ChangeRow => ({ ...row });

/**
 * Records of one family kind with their predecessors (three queries at most, plus `decorate`): pending ones against
 * the versions approved now, a decided one against those in force when it was decided (`asOf`).
 */
export async function loadFamilyChanges(
  manager: EntityManager,
  kind: FamilyKind,
  tenantId: string,
  ids: readonly string[],
  asOf: string | null = null,
): Promise<ChangeSource[]> {
  const pending = await byIds(manager, kind, tenantId, ids);
  const linked = new Map<string, string>();
  for (const row of pending) {
    const target = kind.link ? (row[kind.link] as string | null) : null;
    if (target) linked.set(row.id as string, target);
  }
  const unlinked = pending
    .map((row) => row.id as string)
    .filter((id) => !linked.has(id));
  const found = await familyPredecessors(manager, kind, {
    tenantId,
    ids: unlinked,
    asOf,
  });
  const predecessorOf = new Map([...found, ...linked]);
  const previous = await byIds(manager, kind, tenantId, [
    ...new Set(predecessorOf.values()),
  ]);
  const project = kind.project ?? plain;
  const rows = new Map(
    [...pending, ...previous].map((row) => [row.id as string, project(row)]),
  );
  await kind.decorate?.(manager, tenantId, [...rows.values()]);
  return pending.map((row) => {
    const predecessorId = predecessorOf.get(row.id as string);
    return familySource(kind, {
      id: row.id as string,
      after: rows.get(row.id as string) ?? {},
      before: predecessorId ? (rows.get(predecessorId) ?? null) : null,
    });
  });
}

/** One pending record of a family kind against its predecessor: its fields and the fields its inbox line may show. */
export function familySource(
  kind: FamilyKind,
  record: { id: string; after: ChangeRow; before: ChangeRow | null },
): ChangeSource {
  const { id, after, before } = record;
  const specs =
    typeof kind.specs === 'function' ? kind.specs(after, before) : kind.specs;
  const headlineKeys = kind.headlineKeys?.(before, specs);
  return {
    id,
    after,
    before,
    specs,
    beforeLabel: kind.beforeLabel,
    ...(headlineKeys ? { headlineKeys } : {}),
  };
}
