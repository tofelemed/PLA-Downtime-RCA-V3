import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository, SelectQueryBuilder } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../../common/context/request-context';
import { scopedQuery } from '../../common/query/scoped-query';
import {
  assertCostCurrency,
  parseRcaPolicy,
  RcaPolicy,
  RcaPolicyError,
} from '../../domain/rca/rca-policy';
import { AccountingPoliciesService } from '../../periods/accounting-policies.service';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { ProductionPeriod } from '../../periods/entities/production-period.entity';
import { assertBodyUnitsInScope } from '../../periods/period-scope';
import { PolicyDraftsService } from '../../policies/policy-drafts.service';
import { invalid, invalidReference } from '../../profiles/profile-errors';
import { assertTenantWideWriter } from '../../profiles/profile-scope';
import { CursorCodec, invalidCursor } from '../common/cursor-codec';
import {
  RcaPolicyCreateDto,
  RcaPolicyListQueryDto,
} from './rca-policies-v2.dto';

const KIND = 'rca_policy';

/**
 * `rca_policy` versions over HTTP (plan 3.9, D13). Reads resolve like the trigger service does (the unit's
 * own version, else the tenant-wide one; the D13 default is seeded on first use by
 * AccountingPoliciesService). A new version is a proposed draft of the scope (C02, `PolicyDraftsService`): it is
 * not in force until a second manager approves it at `POST /v2/policy-versions/{id}/approve`, which then ends the
 * previous version (a SuperAdmin may approve its own draft, owner N3 revised).
 */
@Injectable()
export class RcaPoliciesV2Service {
  constructor(
    // any repository registered in V2Module gives the connection's manager (as KpiReportsV2Service)
    @InjectRepository(ProductionPeriod)
    private readonly periods: Repository<ProductionPeriod>,
    private readonly policies: AccountingPoliciesService,
    private readonly drafts: PolicyDraftsService,
  ) {}

  private get manager(): EntityManager {
    return this.periods.manager;
  }

  async current(
    context: RequestContext,
    unitId: string | undefined,
  ): Promise<AccountingPolicy> {
    const tenantId = requireTenantId(context);
    if (unitId) await this.assertUnit(context, tenantId, unitId);
    return this.policies.rcaPolicyInForce(
      this.manager,
      { tenantId, unitId: unitId ?? null },
      new Date(),
    );
  }

  async list(
    context: RequestContext,
    query: RcaPolicyListQueryDto,
  ): Promise<{ items: AccountingPolicy[]; nextCursor: string | null }> {
    const tenantId = requireTenantId(context);
    if (query.unitId) await this.assertUnit(context, tenantId, query.unitId);
    // the tenant-wide D13 default exists before anyone lists versions
    await this.policies.rcaPolicyInForce(
      this.manager,
      { tenantId, unitId: null },
      new Date(),
    );
    const qb = scopedQuery(this.manager.getRepository(AccountingPolicy), 'p', {
      context,
    })
      .andWhere('p.policyKind = :kind', { kind: KIND })
      .andWhere(query.unitId ? 'p.unitId = :unitId' : 'p.unitId IS NULL', {
        unitId: query.unitId,
      });
    const rows = await afterCursor(qb, query.cursor)
      .orderBy('p.version', 'DESC')
      .addOrderBy('p.id', 'DESC')
      .take(query.limit + 1)
      .getMany();
    const items = rows.slice(0, query.limit);
    const last = items[items.length - 1];
    const nextCursor =
      rows.length > query.limit && last
        ? CursorCodec.encode({ sortValue: last.version, id: last.id })
        : null;
    return { items, nextCursor };
  }

  async create(
    context: RequestContext,
    dto: RcaPolicyCreateDto,
  ): Promise<AccountingPolicy> {
    const tenantId = requireTenantId(context);
    const unitId = dto.unitId ?? null;
    if (unitId) await this.assertUnit(context, tenantId, unitId);
    else assertTenantWideWriter(context, tenantId);
    // the tenant-wide default is version 1 of its scope before the first draft (a draft alone hides it from the seed)
    await this.policies.rcaPolicyInForce(
      this.manager,
      { tenantId, unitId: null },
      new Date(),
    );
    return this.drafts.draft(
      context,
      KIND,
      { unitId: unitId ?? undefined, notes: dto.notes },
      (base) => policyBody(dto, base),
    );
  }

  /** A unit of the tenant and of the caller's scope, else 422 INVALID_REFERENCE (no existence leak). */
  private async assertUnit(
    context: RequestContext,
    tenantId: string,
    unitId: string,
  ): Promise<void> {
    assertBodyUnitsInScope(context, [unitId], 'unitId');
    const rows = await this.manager.query<unknown[]>(
      `SELECT 1 FROM "units" WHERE "id" = $1 AND "tenant_id" = $2`,
      [unitId, tenantId],
    );
    if (rows.length === 0) throw invalidReference('unitId', 'unit');
  }
}

/** Keyset on `(version, id)` descending (CONVENTIONS §4); a cursor without a numeric version is 400. */
function afterCursor(
  qb: SelectQueryBuilder<AccountingPolicy>,
  cursor: string | undefined,
): SelectQueryBuilder<AccountingPolicy> {
  if (!cursor) return qb;
  const { sortValue, id } = CursorCodec.decode(cursor);
  if (typeof sortValue !== 'number') throw invalidCursor();
  return qb.andWhere(
    '(p.version < :cursorVersion OR (p.version = :cursorVersion AND p.id < :cursorId))',
    { cursorVersion: sortValue, cursorId: id },
  );
}

/**
 * The stored body, checked by the parser the trigger service applies (422 INVALID_POLICY). Options the
 * body leaves out keep the values of the version in force (a D13 screen sending the five trigger fields
 * does not switch D17 options off); a money limit names its currency.
 */
function policyBody(dto: RcaPolicyCreateDto, inForce: RcaPolicy): RcaPolicy {
  const defined = Object.fromEntries(
    Object.entries(dto).filter(
      ([key, value]) =>
        value !== undefined && key !== 'unitId' && key !== 'notes',
    ),
  );
  try {
    const policy = parseRcaPolicy({
      ...inForce,
      costThreshold: null,
      costCurrency: null,
      ...defined,
    });
    assertCostCurrency(policy);
    return policy;
  } catch (error: unknown) {
    if (error instanceof RcaPolicyError) {
      throw invalid('INVALID_POLICY', error.message);
    }
    throw error;
  }
}
