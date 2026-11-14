import { EntityManager } from 'typeorm';
import { IMPORT_RATE_KIND, RateKind } from '../domain/profiles/profile.types';
import {
  ImportRowError,
  parseImport,
} from '../domain/profiles/rate-import-rows';
import { RateImport, RateImportCounts } from './entities/rate-import.entity';
import { UnitProductRate } from './entities/unit-product-rate.entity';
import { recordImportApplied } from './profile-events';
import {
  overlapsWithApproved,
  ResolvedImportRow,
  resolveImportRows,
} from './rate-import-resolver';
import { nextVersion } from './versioning';

const INSERT_CHUNK = 500;

/** Parsed, resolved rows and every error of the document, by line. */
export interface CheckedImport {
  total: number;
  rows: ResolvedImportRow[];
  errors: ImportRowError[];
}

/**
 * The checks of one rate import revision (plan 2.2 step 4), run by the worker and again on approval: no later
 * revision applied, every row valid and resolved, no overlap with an approved rate of another document. Under the
 * document lock of the caller's transaction.
 */
export async function checkImport(
  manager: EntityManager,
  job: RateImport,
): Promise<CheckedImport> {
  await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
    `rate_imports:${job.tenantId}:${job.kind}:${job.externalId}`,
  ]);
  if (await newerRevisionApplied(manager, job)) {
    const stale = {
      line: 0,
      code: 'stale_revision',
      message: 'a later revision of this document is already applied',
    };
    return { total: 0, rows: [], errors: [stale] };
  }
  const kind = IMPORT_RATE_KIND[job.kind];
  const parsed = parseImport(job.payload, kind === 'sustained');
  const resolved = await resolveImportRows(manager, job.tenantId, parsed.rows);
  const document = { kind, externalId: job.externalId };
  const errors = [
    ...parsed.errors,
    ...resolved.errors,
    ...(await overlapsWithApproved(manager, document, resolved.rows)),
  ].sort((a, b) => a.line - b.line);
  return { total: parsed.total, rows: resolved.rows, errors };
}

/** The counts of a refused document. */
export function failedCounts(
  rows: number,
  report: ImportRowError[],
): RateImportCounts {
  return { rows, inserted: 0, retired: 0, errors: report.length };
}

/** What an imported row is stored as: an approved version of the importer, approved by the approver. */
export interface ImportedRowInput {
  job: Pick<RateImport, 'tenantId' | 'externalId' | 'id' | 'importedBy'>;
  kind: RateKind;
  row: ResolvedImportRow;
  version: number;
  approval: { by: string | null; at: Date };
}

/**
 * One imported rate version (owner D24, page 53 Ask 53.2): drafted by the importer (`createdBy`), approved by the
 * manager approver who approved the import (`approvedBy`), `source = import`.
 */
export function importedRateRow(
  input: ImportedRowInput,
): Partial<UnitProductRate> {
  const { job, kind, row, version, approval } = input;
  return {
    tenantId: job.tenantId,
    profileId: row.profileId,
    rateKind: kind,
    rate: row.rate,
    timebase: row.timebase,
    effectiveFrom: row.from,
    effectiveTo: row.to,
    version,
    state: 'approved',
    approvedBy: approval.by,
    approvedAt: approval.at,
    source: 'import',
    externalId: job.externalId,
    rateImportId: job.id,
    createdBy: job.importedBy,
    updatedBy: approval.by,
  };
}

/**
 * Stores a checked document (on approval): retires the approved rows of its earlier revisions (correction) and inserts
 * the new rows as approved versions, in the caller's transaction. Returns the counts.
 */
export async function applyChecked(
  manager: EntityManager,
  job: RateImport,
  checked: CheckedImport,
  approverId: string | null,
): Promise<RateImportCounts> {
  const kind = IMPORT_RATE_KIND[job.kind];
  const retired = await retirePrevious(manager, job, kind, approverId);
  await insertRows(manager, { job, kind, rows: checked.rows, approverId });
  await recordImportApplied(
    manager,
    job,
    unique(checked.rows.map((r) => r.profileId)),
  );
  return {
    rows: checked.total,
    inserted: checked.rows.length,
    retired,
    errors: 0,
  };
}

async function newerRevisionApplied(
  manager: EntityManager,
  job: RateImport,
): Promise<boolean> {
  const count = await manager
    .createQueryBuilder(RateImport, 'i')
    .where(
      'i.tenantId = :tenantId AND i.kind = :kind AND i.externalId = :externalId',
      { tenantId: job.tenantId, kind: job.kind, externalId: job.externalId },
    )
    .andWhere(`i.state = 'completed' AND i.revision > :revision`, {
      revision: job.revision,
    })
    .getCount();
  return count > 0;
}

/** Retires the approved rows earlier revisions of the document imported; returns how many. */
async function retirePrevious(
  manager: EntityManager,
  job: RateImport,
  kind: RateKind,
  actorId: string | null,
): Promise<number> {
  const result = await manager
    .createQueryBuilder()
    .update(UnitProductRate)
    .set({ state: 'retired', updatedBy: actorId })
    .where(
      `tenant_id = :tenantId AND rate_kind = :kind AND external_id = :externalId AND state = 'approved'`,
      { tenantId: job.tenantId, kind, externalId: job.externalId },
    )
    .execute();
  return result.affected ?? 0;
}

async function insertRows(
  manager: EntityManager,
  input: {
    job: RateImport;
    kind: RateKind;
    rows: readonly ResolvedImportRow[];
    approverId: string | null;
  },
): Promise<void> {
  const { job, kind, rows, approverId } = input;
  const versions = await firstVersions(manager, kind, rows);
  const approval = { by: approverId, at: new Date() };
  const entities = rows.map((row) => {
    const version = versions.get(row.profileId) ?? 1;
    versions.set(row.profileId, version + 1);
    return manager.create(
      UnitProductRate,
      importedRateRow({ job, kind, row, version, approval }),
    );
  });
  await manager.save(UnitProductRate, entities, { chunk: INSERT_CHUNK });
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

/** Next free version per profile for `kind`, taken under each family lock. */
async function firstVersions(
  manager: EntityManager,
  kind: RateKind,
  rows: readonly ResolvedImportRow[],
): Promise<Map<string, number>> {
  const versions = new Map<string, number>();
  for (const profileId of unique(rows.map((r) => r.profileId))) {
    versions.set(
      profileId,
      await nextVersion(manager, UnitProductRate, {
        profileId,
        rateKind: kind,
      }),
    );
  }
  return versions;
}
