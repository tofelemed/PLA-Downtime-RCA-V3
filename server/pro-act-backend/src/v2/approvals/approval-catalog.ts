import { EntityTarget, ObjectLiteral } from 'typeorm';
import { ProductionProfile } from '../../profiles/entities/production-profile.entity';
import { UnitProductRate } from '../../profiles/entities/unit-product-rate.entity';
import { ValuationRate } from '../../profiles/entities/valuation-rate.entity';
import { GradeTransitionStandard } from '../../profiles/entities/transition-standard.entity';
import { UnitStream } from '../../plant-model/entities/unit-stream.entity';
import { PlantFlowRoute } from '../../plant-model/entities/plant-flow-route.entity';
import { UnitImpactRule } from '../../plant-model/entities/unit-impact-rule.entity';
import { UnitPlantTotalVersion } from '../../plant-model/entities/unit-plant-total-version.entity';
import { DemandStatus } from '../../valuation/entities/demand-status.entity';
import { PROFILE_APPROVERS } from '../profiles/profile-roles';
import { FINANCE_APPROVERS } from '../valuation/valuation-roles';

export type ApprovalAction =
  | 'approve'
  | 'retire'
  | 'reject'
  | 'return'
  | 'activate';
export const APPROVAL_TARGET_FACTS = [
  'periodId',
  'planId',
  'revision',
  'monthKey',
  'eventId',
  'profileId',
] as const;
export type ApprovalTargetFact = (typeof APPROVAL_TARGET_FACTS)[number];
export interface ApprovalDefinition {
  kind: string;
  label: string;
  entity: EntityTarget<ObjectLiteral>;
  pending: string;
  roles: readonly string[];
  unit?: string;
  secondUnit?: string;
  author?: string;
  state?: string;
  version?: string;
  /** SQL of when the request was made, the item's `createdAt`, its order and its cursor (default: the record's `r.createdAt`) */
  createdAt?: string;
  title: string;
  summary: string;
  href: string;
  resource?: string;
  commandId?: string;
  actions?: ApprovalAction[];
  supersede?: boolean;
  /**
   * SQL of the sentence saying what must be done on the record before it can be approved, NULL when nothing is missing.
   * It mirrors a check the approval itself makes, so the approver reads it instead of meeting a refusal.
   */
  waitsFor?: string;
  /** facts of the record the inline decision forms need (SQL per fact), e.g. the period of a revision */
  target?: Partial<Record<ApprovalTargetFact, string>>;
  /**
   * SQL of the person this decision must be independent of (separation of duties) when it is not the
   * row's `author`, e.g. the proposer of the correction behind a restatement; null = no conflict
   */
  requester?: string;
  /**
   * A multi-person requester rule: SQL that is true when `user` (SQL of a uuid) is one of the people this decision
   * must be independent of (e.g. everyone who took part in an RCA investigation). Replaces `requester` / `author` for
   * `canDecide` and the decidable filter.
   */
  requesters?: (user: string) => string;
  /** this step has no separation-of-duties rule: the requester may decide it too */
  ownMayDecide?: boolean;
  /** why a requester may not decide this step (default: a different approver decides) */
  ownReason?: string;
  joins?: Array<{
    entity: EntityTarget<ObjectLiteral>;
    alias: string;
    on: string;
  }>;
}
export const PROFILE_JOIN = {
  entity: ProductionProfile,
  alias: 'p',
  on: 'p.id = r.profileId AND p.tenantId = r.tenantId',
};
/** The checks of `ProfilesService.approve`: the unit and time basis, then a planning or sustained rate (own or carried over). */
const PROFILE_WAITS_FOR = `CASE
  WHEN r.quantityUom IS NULL OR r.rateTimebase IS NULL THEN 'Set the quantity unit and the rate time basis of this profile before it can be approved.'
  WHEN NOT EXISTS (SELECT 1 FROM unit_product_rates wr WHERE wr.tenant_id = r.tenantId AND wr.profile_id = r.id AND wr.rate_kind IN ('planning', 'sustained') AND wr.state <> 'retired')
   AND NOT EXISTS (SELECT 1 FROM production_profiles wp WHERE wp.tenant_id = r.tenantId AND wp.unit_id = r.unitId AND wp.product_id = r.productId AND wp.operating_mode = r.operatingMode AND wp.state = 'approved')
  THEN 'Add a planning or sustained rate to this profile before it can be approved.' END`;
export const VERSION_APPROVALS: ApprovalDefinition[] = [
  {
    kind: 'profile',
    label: 'Production profile',
    entity: ProductionProfile,
    unit: 'r.unitId',
    title: "r.operatingMode || ' profile'",
    summary:
      "concat('Product ', r.productId, ' · ', r.quantityUom, ' / ', r.rateTimebase)",
    href: "'/planning/profiles/' || r.id || '#profile-version'",
    target: { profileId: 'r.id' },
    resource: 'profiles',
    waitsFor: PROFILE_WAITS_FOR,
  },
  {
    kind: 'rate',
    label: 'Production rate',
    entity: UnitProductRate,
    unit: 'p.unitId',
    joins: [PROFILE_JOIN],
    title: "r.rateKind || ' rate'",
    summary: "concat(r.rate, ' / ', r.timebase)",
    href: "'/planning/profiles/' || r.profileId || '#rate-' || r.id",
    target: { profileId: 'r.profileId' },
    resource: 'rates',
  },
  {
    kind: 'valuation-rate',
    label: 'Valuation rate',
    entity: ValuationRate,
    unit: 'p.unitId',
    joins: [PROFILE_JOIN],
    roles: FINANCE_APPROVERS,
    title: "r.basis || ' valuation rate'",
    summary: "concat(r.value, ' ', r.currency, ' / ', r.perUom)",
    href: "CASE WHEN r.profileId IS NOT NULL THEN '/planning/profiles/' || r.profileId || '#valuation-rate-' || r.id ELSE '/planning?tab=profiles' END",
    target: { profileId: 'r.profileId' },
    resource: 'valuation-rates',
  },
  {
    kind: 'transition-standard',
    label: 'Transition standard',
    entity: GradeTransitionStandard,
    unit: 'r.unitId',
    title: "'Grade transition'",
    summary: "concat(r.referenceSeconds, ' seconds · ', r.operatingMode)",
    href: "'/planning?tab=transitions&unitId=' || r.unitId || '#transition-standard-' || r.id",
    resource: 'transition-standards',
  },
  {
    kind: 'unit-stream',
    label: 'Unit stream',
    entity: UnitStream,
    unit: 'r.unitId',
    title: 'r.name',
    summary: "concat(r.code, ' · capacity share ', r.capacityShare)",
    href: "'/planning?tab=streams&unitId=' || r.unitId || '#unit-stream-' || r.id",
    resource: 'unit-streams',
  },
  {
    kind: 'flow-route',
    label: 'Plant flow route',
    entity: PlantFlowRoute,
    unit: 'r.fromUnitId',
    secondUnit: 'r.toUnitId',
    title: "r.routeRole || ' route'",
    summary: "concat('To unit ', r.toUnitId)",
    href: "'/master-data/plant-flow#flow-route-' || r.id",
    resource: 'flow-routes',
  },
  {
    kind: 'unit-impact-rule',
    label: 'Unit impact rule',
    entity: UnitImpactRule,
    unit: 'r.unitId',
    title: "r.mode || ' impact rule'",
    summary: "concat('Asset ', r.assetId, ' · fraction ', r.fraction)",
    href: "'/master-data/unit-impact-rules#unit-impact-rule-' || r.id",
    resource: 'unit-impact-rules',
  },
  {
    kind: 'unit-plant-total',
    label: 'Plant total setting',
    entity: UnitPlantTotalVersion,
    unit: 'r.unitId',
    title:
      "CASE WHEN r.countsInPlantTotal THEN 'Counts in plant total' ELSE 'Left out of plant total' END",
    summary: 'r.reason',
    href: "'/master-data/units/' || r.unitId",
    resource: 'unit-plant-total-versions',
  },
  {
    kind: 'demand-status',
    label: 'Demand status',
    entity: DemandStatus,
    roles: FINANCE_APPROVERS,
    title: "r.status || ' demand'",
    summary: "concat('Product ', r.productId)",
    href: "'/finance?tab=demand#demand-status-' || r.id",
    resource: 'demand-statuses',
    supersede: true,
  },
].map((definition) => ({
  pending: "r.state = 'draft'",
  roles: PROFILE_APPROVERS,
  actions: ['approve', 'retire'],
  supersede: true,
  ...definition,
}));
