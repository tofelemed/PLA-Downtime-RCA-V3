import { EntityManager, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { RequestContext } from '../../common/context/request-context';
import { scopedQuery } from '../../common/query/scoped-query';
import { legacyRolesOf } from '../../auth/roles/legacy-roles-of';
import { Unit } from '../../unit/unit.entity';
import { User } from '../../users/user.entity';
import {
  APPROVAL_TARGET_FACTS,
  ApprovalAction,
  ApprovalDefinition,
  ApprovalTargetFact,
} from './approval-catalog';
import { ApprovalCursor } from './approval-cursor';
import {
  ApprovalInboxQueryDto,
  ApprovalItemView,
} from './approval-inbox-v2.dto';
import { ApprovalOutcomeSql } from './approval-outcomes';
import { approvalScope } from './approval-scope';

export interface InboxRow {
  id: string;
  title: string;
  summary: string | null;
  state: string;
  at: string;
  unitId: string | null;
  unitName: string | null;
  authorId: string | null;
  authorName: string | null;
  requesterId: string | null;
  /** the reader is one of the step's requesters (its `requesters` rule); read only for a step with that rule */
  requesterConflict?: boolean | null;
  href: string;
  commandId: string;
  version: number | null;
  rowVersion: number;
  targetPeriodId: string | null;
  targetPlanId: string | null;
  targetRevision: number | null;
  targetMonthKey: string | null;
  targetEventId: string | null;
  targetProfileId: string | null;
  /** what must be done on the record before it can be approved (its kind's `waitsFor` rule) */
  waitsFor?: string | null;
  /** the decided-record read only (page 42 Ask 42.1) */
  outcomeDecision?: string | null;
  outcomeBy?: string | null;
  outcomeByName?: string | null;
  outcomeAt?: string | null;
  outcomeReason?: string | null;
  outcomeSelf?: boolean | null;
}
const targetAlias = (fact: ApprovalTargetFact) =>
  `target${fact.charAt(0).toUpperCase()}${fact.slice(1)}`;
const TARGET_CAST: Readonly<Record<ApprovalTargetFact, string>> = {
  periodId: 'text',
  planId: 'text',
  revision: 'int',
  monthKey: 'text',
  eventId: 'text',
  profileId: 'text',
};
type InboxQuery = SelectQueryBuilder<ObjectLiteral>;
/** Whom the decision must be independent of: the requester rule of the step, else the record's author. */
const requesterOf = (definition: ApprovalDefinition) =>
  definition.requester ?? definition.author ?? 'r.createdBy';
/** When the request was made: the item's time, its order and its cursor read the same value (UI review 42.6). */
const requestedAtOf = (definition: ApprovalDefinition) =>
  definition.createdAt ?? 'r.createdAt';
/** The reader in a step's multi-person requester rule (`requesters`). */
const READER = ':inboxUserId::uuid';
/** The single requester, and whether the reader is one of the requesters when the step has that rule. */
const requesterColumns = (definition: ApprovalDefinition): string[] => [
  `${requesterOf(definition)} AS "requesterId"`,
  ...(definition.requesters
    ? [`${definition.requesters(READER)} AS "requesterConflict"`]
    : []),
];
function selectRow(
  qb: InboxQuery,
  context: RequestContext,
  definition: ApprovalDefinition,
): void {
  const author = definition.author ?? 'r.createdBy';
  qb.leftJoin(
    Unit,
    'u',
    `u.id = ${definition.unit ?? 'NULL::uuid'} AND u.tenantId = r.tenantId`,
  );
  qb.leftJoin(User, 'a', `a.id = ${author} AND a.tenantId = r.tenantId`);
  qb.select([
    'r.id AS "id"',
    `${definition.title} AS "title"`,
    `left(coalesce((${definition.summary})::text, ''), 2000) AS "summary"`,
    `${definition.state ?? 'r.state'} AS "state"`,
    `to_char(${requestedAtOf(definition)} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "at"`,
    `${definition.unit ?? 'NULL::uuid'} AS "unitId"`,
    'u.name AS "unitName"',
    `${author} AS "authorId"`,
    'a.name AS "authorName"',
    ...requesterColumns(definition),
    `${definition.href} AS "href"`,
    `${definition.commandId ?? 'r.id'} AS "commandId"`,
    `${definition.version ?? (definition.actions?.length ? 'r.version' : 'NULL::int')} AS "version"`,
    'r.rowVersion AS "rowVersion"',
    `(${definition.waitsFor ?? 'NULL'})::text AS "waitsFor"`,
    ...APPROVAL_TARGET_FACTS.map(
      (fact) =>
        `(${definition.target?.[fact] ?? 'NULL'})::${TARGET_CAST[fact]} AS "${targetAlias(fact)}"`,
    ),
  ]);
  if (definition.requesters) qb.setParameter('inboxUserId', context.userId);
}
/** The decision columns of a decided record and the decider's name (one join, same tenant). */
function selectOutcome(qb: InboxQuery, outcome: ApprovalOutcomeSql): void {
  qb.leftJoin(
    User,
    'dby',
    `dby.id::text = (${outcome.by})::text AND dby.tenantId = r.tenantId`,
  );
  qb.addSelect([
    `(${outcome.decision})::text AS "outcomeDecision"`,
    `(${outcome.by})::text AS "outcomeBy"`,
    'dby.name AS "outcomeByName"',
    `to_char((${outcome.at}) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "outcomeAt"`,
    `(${outcome.reason ?? 'NULL'})::text AS "outcomeReason"`,
    `coalesce((${outcome.selfDecided ?? 'false'}), false) AS "outcomeSelf"`,
  ]);
}
function workflowScope(
  qb: InboxQuery,
  context: RequestContext,
  definition: ApprovalDefinition,
): void {
  if (
    definition.kind !== 'month-materiality' ||
    context.isSuperAdmin ||
    context.roles.includes('OrgAdmin')
  )
    return;
  const roles = [
    ...legacyRolesOf(context),
    ...context.scopes
      .filter(
        (scope) =>
          scope.tenantId === context.tenantId && scope.kind === 'tenant',
      )
      .map((scope) => scope.role),
  ];
  qb.andWhere(
    `(pol.body->'materiality'->'reviewerRoles') ?| ARRAY[:...materialityRoles]::text[]`,
    { materialityRoles: roles.length ? roles : ['__none__'] },
  );
}
/** Mirrors `decision`: a requester's own record stays only where a decision is still open to them. */
function decidableOnly(
  qb: InboxQuery,
  context: RequestContext,
  definition: ApprovalDefinition,
): void {
  if (context.isSuperAdmin || definition.ownMayDecide) return;
  if (definition.actions?.includes('retire')) return;
  if (definition.requesters) {
    qb.andWhere(`NOT ${definition.requesters(READER)}`, {
      inboxUserId: context.userId,
    });
    return;
  }
  qb.andWhere(
    `(${requesterOf(definition)}) IS DISTINCT FROM :inboxUserId::uuid`,
    { inboxUserId: context.userId },
  );
}
/** The header unit: that unit's records and plant-wide ones (no unit); a kind without a unit is plant-wide. */
function unitOnly(
  qb: InboxQuery,
  definition: ApprovalDefinition,
  unitId: string,
): void {
  if (!definition.unit) return;
  const units = [definition.unit, definition.secondUnit].filter(Boolean);
  const matches = units.map((unit) => `${unit} = :inboxUnitId::uuid`);
  qb.andWhere(`(${matches.join(' OR ')} OR ${definition.unit} IS NULL)`, {
    inboxUnitId: unitId,
  });
}
/** What narrows the inbox rows of one kind, shared by the list, the record read and the badge count. */
export interface InboxFilter {
  decidable?: ApprovalInboxQueryDto['decidable'];
  /** the header unit (the list only) */
  unitId?: string;
  /** one pending record (the approval detail), still under the caller's role and scope */
  recordId?: string;
  /** read the record as decided instead of pending, under the same role and scope (page 42 Ask 42.1) */
  outcome?: ApprovalOutcomeSql;
}
/**
 * The rows of one kind the caller may see: tenant, pending (or decided) rule, joins, role / record scope and the
 * decidable rule. Null when the caller's roles can never see the kind, so nothing is queried.
 */
export function inboxRowsQuery(
  manager: EntityManager,
  context: RequestContext,
  definition: ApprovalDefinition,
  filter: InboxFilter,
): InboxQuery | null {
  const scope = approvalScope(context, definition.roles, definition.unit);
  if (scope.sql === 'FALSE') return null;
  if (
    definition.kind === 'rca-closure' &&
    !context.isSuperAdmin &&
    !context.roles.includes('manager_approver')
  )
    return null;
  const qb = scopedQuery(manager.getRepository(definition.entity), 'r', {
    context,
  }).andWhere(filter.outcome ? filter.outcome.decided : definition.pending);
  for (const join of definition.joins ?? [])
    qb.leftJoin(
      manager.connection.getMetadata(join.entity).tablePath,
      join.alias,
      join.on,
    );
  qb.andWhere(scope.sql, scope.parameters);
  if (definition.secondUnit)
    qb.andWhere(
      approvalScope(context, definition.roles, definition.secondUnit).sql,
      scope.parameters,
    );
  workflowScope(qb, context, definition);
  if (filter.decidable === 'true') decidableOnly(qb, context, definition);
  if (filter.unitId) unitOnly(qb, definition, filter.unitId);
  if (filter.recordId)
    qb.andWhere('r.id = :recordId', { recordId: filter.recordId });
  return qb;
}
export async function queryInboxRows(
  manager: EntityManager,
  context: RequestContext,
  definition: ApprovalDefinition,
  page: Omit<InboxFilter, 'decidable' | 'unitId'> & {
    query: Pick<ApprovalInboxQueryDto, 'limit' | 'decidable' | 'unitId'>;
    cursor: ApprovalCursor | null;
  },
): Promise<InboxRow[]> {
  const qb = inboxRowsQuery(manager, context, definition, {
    ...page,
    decidable: page.query.decidable,
    unitId: page.query.unitId,
  });
  if (!qb) return [];
  selectRow(qb, context, definition);
  if (page.outcome) selectOutcome(qb, page.outcome);
  const requestedAt = requestedAtOf(definition);
  if (page.cursor)
    qb.andWhere(
      `(${requestedAt}, r.id, :kind) > (:at::timestamptz, :id::uuid, :cursorKind)`,
      {
        kind: definition.kind,
        at: page.cursor.at,
        id: page.cursor.id,
        cursorKind: page.cursor.kind,
      },
    );
  return qb
    .orderBy(requestedAt, 'ASC')
    .addOrderBy('r.id', 'ASC')
    .limit(page.query.limit + 1)
    .getRawMany<InboxRow>();
}
const OWN_REQUEST = 'A different approver must decide your own request.';
function decision(
  definition: ApprovalDefinition,
  own: boolean,
  actions: ApprovalItemView['actions'],
): Pick<ApprovalItemView, 'canDecide' | 'decisionBlockedReason'> {
  if (actions.length > 0) {
    const open = actions.some((action) => !action.disabledReason);
    return {
      canDecide: open,
      decisionBlockedReason: open ? null : (actions[0].disabledReason ?? null),
    };
  }
  const blocked = own && !definition.ownMayDecide;
  return {
    canDecide: !blocked,
    decisionBlockedReason: blocked
      ? (definition.ownReason ?? OWN_REQUEST)
      : null,
  };
}
/** The reader is whom the decision must be independent of: one of the step's requesters, else its requester. */
const isRequester = (
  definition: ApprovalDefinition,
  row: InboxRow,
  userId: string | null,
) =>
  definition.requesters
    ? row.requesterConflict === true
    : row.requesterId === userId;
/** Why a decision is closed: the reader's own request first, then what an approval still waits for. */
function disabledReasonOf(
  action: ApprovalAction,
  own: boolean,
  waitsFor: string | null,
): string | null {
  if (own && action !== 'retire') return OWN_REQUEST;
  return action === 'approve' ? waitsFor : null;
}
export function toApprovalItem(
  context: RequestContext,
  definition: ApprovalDefinition,
  row: InboxRow,
): ApprovalItemView {
  const own =
    !context.isSuperAdmin && isRequester(definition, row, context.userId);
  const actions = (definition.actions ?? []).map((action) => ({
    action,
    disabledReason: disabledReasonOf(action, own, row.waitsFor ?? null),
  }));
  return {
    id: row.id,
    kind: definition.kind,
    kindLabel: definition.label,
    title: row.title,
    summary: row.summary ?? '',
    state: row.state,
    createdAt: row.at,
    unitId: row.unitId,
    unitName: row.unitName,
    authorId: row.authorId,
    authorName: row.authorName,
    requiredRoles: [...definition.roles],
    reviewHref: row.href,
    resource: definition.resource ?? null,
    commandId: row.commandId,
    version: row.version,
    rowVersion: row.rowVersion,
    supersede: definition.supersede === true,
    actions,
    ...decision(definition, own, actions),
    waitsFor: row.waitsFor ?? null,
    headline: null,
    target: {
      periodId: row.targetPeriodId,
      planId: row.targetPlanId,
      revision: row.targetRevision,
      monthKey: row.targetMonthKey,
      eventId: row.targetEventId,
      profileId: row.targetProfileId,
    },
    outcome: null,
  };
}
