import { countInbox } from './approval-inbox-count';
import { queryInboxRows, toApprovalItem } from './approval-inbox-query';
import { toDecidedItem } from './approval-outcome-item';
import { APPROVAL_OUTCOMES } from './approval-outcomes';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../../common/context/request-context';
import { VERSION_APPROVALS } from './approval-catalog';
import { WORKFLOW_APPROVALS } from './approval-workflows';
import {
  ApprovalChangesView,
  ApprovalInboxCountQueryDto,
  ApprovalInboxCountView,
  ApprovalInboxQueryDto,
  ApprovalInboxView,
  ApprovalItemView,
} from './approval-inbox-v2.dto';
import { ApprovalChangesService } from './changes/approval-changes.service';
import { decidedAfterLabel, PENDING_LABEL } from './changes/decided-label';
import {
  cursorBinding,
  decodeApprovalCursor,
  encodeApprovalCursor,
} from './approval-cursor';

export const APPROVAL_DEFINITIONS = [
  ...VERSION_APPROVALS,
  ...WORKFLOW_APPROVALS,
];
@Injectable()
export class ApprovalInboxService {
  constructor(
    @InjectEntityManager() private readonly manager: EntityManager,
    private readonly changes: ApprovalChangesService,
  ) {}
  /** The header badge: one aggregate statement over every kind the caller may see, never the rows. */
  async count(
    context: RequestContext,
    query: ApprovalInboxCountQueryDto,
  ): Promise<ApprovalInboxCountView> {
    requireTenantId(context);
    const definitions = definitionsOf(query.kind);
    return {
      count: await countInbox(
        this.manager,
        context,
        definitions,
        query.decidable,
      ),
    };
  }
  async list(
    context: RequestContext,
    query: ApprovalInboxQueryDto,
  ): Promise<ApprovalInboxView> {
    const tenantId = requireTenantId(context);
    const definitions = definitionsOf(query.kind);
    const binding = cursorBinding(context, listBindingOf(query));
    const cursor = decodeApprovalCursor(query.cursor, binding);
    const pages = await Promise.all(
      definitions.map(async (definition) =>
        (
          await queryInboxRows(this.manager, context, definition, {
            query,
            cursor,
          })
        ).map((row) => toApprovalItem(context, definition, row)),
      ),
    );
    const page = approvalPage(pages.flat(), {
      limit: query.limit,
      binding,
      tenantId,
    });
    return { ...page, items: await this.withHeadlines(tenantId, page.items) };
  }

  /** One batch per kind on the page (only the rows shown), never one read per row. */
  private async withHeadlines(
    tenantId: string,
    items: ApprovalItemView[],
  ): Promise<ApprovalItemView[]> {
    const kinds = [...new Set(items.map((item) => item.kind))];
    const headlines = await Promise.all(
      kinds.map(async (kind) => {
        const ids = items
          .filter((item) => item.kind === kind)
          .map((item) => item.id);
        return [
          kind,
          await this.changes.headlinesOf(tenantId, kind, ids),
        ] as const;
      }),
    );
    const byKind = new Map(headlines);
    return items.map((item) => ({
      ...item,
      headline: byKind.get(item.kind)?.get(item.id) ?? null,
    }));
  }

  /**
   * "Exactly the value needing approval" of one record: its fields against the approved / effective predecessor, or its
   * full content without one. A decided record reads against the predecessor in force when it was decided, never
   * today's (UI review 42.5), its value column headed by the decision, never "Pending" (fix round 9). Same 404 / 400
   * as `get`.
   */
  async changesOf(
    context: RequestContext,
    kind: string,
    id: string,
  ): Promise<ApprovalChangesView> {
    const item = await this.get(context, kind, id);
    const sets = await this.changes.changesOf(
      requireTenantId(context),
      kind,
      [id],
      item.outcome?.decidedAt ?? null,
    );
    const set = sets.get(id) ?? {
      mode: 'full',
      beforeLabel: null,
      afterLabel: PENDING_LABEL,
      fields: [],
    };
    const afterLabel = decidedAfterLabel(
      item.kind,
      item.outcome?.decision ?? null,
      set.afterLabel,
    );
    return { kind: item.kind, id: item.id, ...set, afterLabel };
  }

  /**
   * One record of the inbox (the approval detail page): the same row, role / scope filter and separation-of-duties
   * actions as the list while it is pending. Once decided or withdrawn it is read with its `outcome` and no actions,
   * under the same role and scope (page 42 Ask 42.1, owner D22). 404 when it is neither, not in the caller's approval
   * scope or not in the plant — the answer never says that a record outside the caller's roles exists.
   */
  async get(
    context: RequestContext,
    kind: string,
    id: string,
  ): Promise<ApprovalItemView> {
    requireTenantId(context);
    const definition = APPROVAL_DEFINITIONS.find((item) => item.kind === kind);
    if (!definition) throw new BadRequestException('Unknown approval kind');
    const read = { query: { limit: 1 }, cursor: null, recordId: id };
    const [row] = await queryInboxRows(this.manager, context, definition, read);
    if (row) {
      const [item] = await this.withHeadlines(requireTenantId(context), [
        toApprovalItem(context, definition, row),
      ]);
      return item;
    }
    const outcome = APPROVAL_OUTCOMES[definition.kind];
    const [decided] = outcome
      ? await queryInboxRows(this.manager, context, definition, {
          ...read,
          outcome,
        })
      : [];
    if (!decided)
      throw new NotFoundException('This record is not pending your approval');
    return toDecidedItem(context, definition, decided);
  }
}
/** Every kind, or the one asked for; 400 for an unknown kind. */
function definitionsOf(kind: string | undefined) {
  if (kind && !APPROVAL_DEFINITIONS.some((item) => item.kind === kind))
    throw new BadRequestException('Unknown approval kind');
  return APPROVAL_DEFINITIONS.filter((item) => !kind || item.kind === kind);
}
function approvalPage(
  all: ApprovalItemView[],
  page: { limit: number; binding: string; tenantId: string },
): ApprovalInboxView {
  all.sort(
    (a, b) =>
      a.createdAt.localeCompare(b.createdAt) ||
      a.id.localeCompare(b.id) ||
      a.kind.localeCompare(b.kind),
  );
  const items = all.slice(0, page.limit);
  const last = items.at(-1);
  const nextCursor =
    all.length > page.limit && last
      ? encodeApprovalCursor({
          at: last.createdAt,
          id: last.id,
          kind: last.kind,
          binding: page.binding,
        })
      : null;
  return {
    items,
    nextCursor,
    asOf: new Date().toISOString(),
    scope: { tenantId: page.tenantId },
  };
}
/** A cursor is good only for the kind, decidable and unit filters it was issued for. */
function listBindingOf(query: ApprovalInboxQueryDto): string | undefined {
  const parts = [
    query.decidable === 'true' ? 'decidable' : '',
    query.unitId ? `unit:${query.unitId}` : '',
  ].filter(Boolean);
  return parts.length ? [query.kind ?? '', ...parts].join('|') : query.kind;
}
