import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { scopedQuery } from '../common/query/scoped-query';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { assertBodyUnitsInScope } from '../periods/period-scope';
import {
  invalid,
  invalidReference,
  notFound,
} from '../profiles/profile-errors';
import { keysetPage } from '../v2/common/keyset-page';
import { listResponse, ListResponse } from '../v2/common/response';
import {
  PolicyCurrentQueryDto,
  PolicyVersionListQueryDto,
} from '../v2/plant-policies/policy-versions-v2.dto';
import {
  PolicyCurrentV2View,
  PolicyVersionV2View,
  toPolicyVersionView,
} from '../v2/plant-policies/policy-versions-v2.view';
import { PLANT_POLICY_KINDS, plantPolicy } from './plant-policy-kinds';
import { policyInForce, policyScopeOf } from './policy-scope-lock';

/**
 * Owner N2: who approved a version no person approved — the service of its approval entry in the history (actor
 * NULL, e.g. 'migration'), for the given rows only. One LATERAL top-1 per row on IDX_audit_log_tenant_entity_at.
 */
const APPROVED_BY_SERVICE_SQL = `SELECT k."id"::text AS "id", a."service"
  FROM unnest($2::uuid[]) AS k("id")
  CROSS JOIN LATERAL (
    SELECT l."service" FROM "audit_log" l
     WHERE l."tenant_id" = $1 AND l."entity_type" = 'accounting_policy' AND l."entity_id" = k."id"
       AND l."actor_id" IS NULL AND l."action" LIKE '%.approved'
     ORDER BY l."at" DESC
     LIMIT 1) a`;

/** Reads of plant-rule versions: a page of one kind's versions, the version in force of a scope with its drafts, one version. */
@Injectable()
export class PolicyVersionsQueryService {
  private readonly manager: EntityManager;

  constructor(
    @InjectRepository(AccountingPolicy)
    private readonly rows: Repository<AccountingPolicy>,
  ) {
    this.manager = rows.manager;
  }

  async list(
    context: RequestContext,
    query: PolicyVersionListQueryDto,
  ): Promise<ListResponse<PolicyVersionV2View>> {
    const qb = scopedQuery(this.rows, 'p', {
      context,
      unitProperty: 'unitId',
    }).andWhere('p.policyKind = :kind', { kind: query.kind });
    if (query.unitId) qb.andWhere('p.unitId = :unitId', query);
    if (query.state === 'proposed')
      qb.andWhere('p.approvedAt IS NULL AND p.rejectedAt IS NULL');
    if (query.state === 'approved') qb.andWhere('p.approvedAt IS NOT NULL');
    if (query.state === 'rejected') qb.andWhere('p.rejectedAt IS NOT NULL');
    const page = await keysetPage(qb, {
      alias: 'p',
      property: 'createdAt',
      direction: 'DESC',
      cursor: query.cursor,
      limit: query.limit,
    });
    return listResponse(
      await this.views(context, page.items),
      page.nextCursor,
      {
        tenantId: requireTenantId(context),
      },
    );
  }

  async current(
    context: RequestContext,
    query: PolicyCurrentQueryDto,
  ): Promise<PolicyCurrentV2View> {
    const tenantId = requireTenantId(context);
    await this.assertScope(context, query);
    const scope = policyScopeOf(tenantId, query.kind, query.unitId ?? null);
    const inForce = await policyInForce(this.manager, scope, new Date());
    // unit-property scoping, as `list` and `get`: a unit-restricted caller never sees plant-wide drafts it
    // could not open; the plant version in force still shows, as the rule applied to its units
    const drafts = await scopedQuery(this.rows, 'p', {
      context,
      unitProperty: 'unitId',
    })
      .andWhere('p.policyKind = :kind AND p.scopeKey = :scopeKey', scope)
      .andWhere('p.approvedAt IS NULL AND p.rejectedAt IS NULL')
      .andWhere('p.basedOnId IS NOT DISTINCT FROM :basedOnId', {
        basedOnId: inForce?.id ?? null,
      })
      .orderBy('p.version', 'ASC')
      .getMany();
    const views = await this.views(
      context,
      inForce ? [inForce, ...drafts] : drafts,
    );
    return {
      kind: query.kind,
      unitId: scope.unitId,
      inForce: inForce ? views[0] : null,
      drafts: inForce ? views.slice(1) : views,
    };
  }

  async get(context: RequestContext, id: string): Promise<PolicyVersionV2View> {
    const row = await scopedQuery(this.rows, 'p', {
      context,
      unitProperty: 'unitId',
    })
      .andWhere('p.id = :id AND p.policyKind IN (:...kinds)', {
        id,
        kinds: PLANT_POLICY_KINDS,
      })
      .getOne();
    if (!row) throw notFound('Plant rule version');
    const [view] = await this.views(context, [row]);
    return view;
  }

  /** Views of the rows, with the approving service of those approved without a person (one query). */
  private async views(
    context: RequestContext,
    rows: AccountingPolicy[],
  ): Promise<PolicyVersionV2View[]> {
    const unsigned = rows
      .filter((row) => row.approvedAt && row.approvedBy === null)
      .map((row) => row.id);
    const services = new Map<string, string | null>();
    if (unsigned.length > 0) {
      const found = await this.manager.query<
        Array<{ id: string; service: string | null }>
      >(APPROVED_BY_SERVICE_SQL, [requireTenantId(context), unsigned]);
      for (const entry of found) services.set(entry.id, entry.service);
    }
    return rows.map((row) =>
      toPolicyVersionView(row, services.get(row.id) ?? null),
    );
  }

  /** A unit of the plant in the caller's scope, and only for a kind a unit may override (422 PLANT_WIDE_POLICY). */
  private async assertScope(
    context: RequestContext,
    query: PolicyCurrentQueryDto,
  ): Promise<void> {
    if (!query.unitId) return;
    const definition = plantPolicy(query.kind);
    if (definition.scope === 'plant') {
      throw invalid(
        'PLANT_WIDE_POLICY',
        `${definition.label} is set for the whole plant, never per unit`,
      );
    }
    assertBodyUnitsInScope(context, [query.unitId], 'unitId');
    const found = await this.manager.query<unknown[]>(
      `SELECT 1 FROM "units" WHERE "id" = $1 AND "tenant_id" = $2`,
      [query.unitId, requireTenantId(context)],
    );
    if (found.length === 0) throw invalidReference('unitId', 'unit');
  }
}
