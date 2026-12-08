/**
 * Go-live gate (final wave 2): every plant-wide plant rule in force on HDPE-TRAIN is signed off by a person. The
 * versions a migration or a first-use seed put in force (month close, reconciliation deadlines, coverage gate,
 * tolerance and coding gates, work reminders) were approved by no person, so the gate's "Plant rules signed off"
 * check reads needs attention. Reza drafts the values in force as a new version and Maryam, a second manager
 * approver, signs it off (C02); it is in force from approval (no backdate). A rule a person signed off is kept.
 * OEE rules and RCA triggers are signed off by the policies step and the guide lessons.
 */
import {
  plantPolicy,
  PlantPolicyKind,
} from '../../src/policies/plant-policy-kinds';
import { editableTolerance } from '../../src/v2/plant-policies/engine-policies-v2.dto';
import { editableWorkReminders } from '../../src/v2/plant-policies/work-reminder-policies-v2.dto';
import {
  editableCoverageGate,
  editableMonthClose,
  editableSla,
} from '../../src/v2/plant-policies/workflow-policies-v2.dto';
import { TrainContext } from './train-context';

export interface SignOffRule {
  kind: PlantPolicyKind;
  /** the rule's draft route */
  path: string;
  /** the create body's rule fields of a stored body */
  fields(body: unknown): object;
}

interface VersionRow {
  id: string;
  signedOff: boolean;
  body: Record<string, unknown>;
  state?: string;
  createdBy?: string | null;
}

interface CurrentView {
  inForce: VersionRow | null;
  /** pending drafts prepared from the version in force */
  drafts?: readonly VersionRow[];
}

export const SIGN_OFF_NOTE =
  'HDPE-TRAIN commissioning: the plant signs off the values in force (go-live gate, plant rules signed off)';

export const PLANT_RULE_SIGN_OFFS: readonly SignOffRule[] = [
  {
    kind: 'month_close',
    path: '/v2/month-close-policies',
    fields: (body) =>
      editableMonthClose(plantPolicy('month_close').parse(body)),
  },
  {
    kind: 'reconciliation_sla',
    path: '/v2/reconciliation-sla-policies',
    fields: (body) =>
      editableSla(plantPolicy('reconciliation_sla').parse(body)),
  },
  {
    kind: 'coverage_gate',
    path: '/v2/coverage-gate-policies',
    fields: (body) =>
      editableCoverageGate(plantPolicy('coverage_gate').parse(body)),
  },
  {
    kind: 'reconciliation_tolerance',
    path: '/v2/reconciliation-tolerance-policies',
    fields: (body) =>
      editableTolerance(plantPolicy('reconciliation_tolerance').parse(body)),
  },
  {
    kind: 'work_reminders',
    path: '/v2/work-reminder-policies',
    fields: (body) =>
      editableWorkReminders(plantPolicy('work_reminders').parse(body)),
  },
];

/** Signed off = a person approved the version in force; a migration or built-in seed never signs one off (N4). */
export function needsSignOff(current: CurrentView): boolean {
  return !current.inForce?.signedOff;
}

/** A pending draft this author already posted (a run stopped before the approval): reused, never a second one. */
export function reusableDraft(
  current: CurrentView,
  authorId: string | undefined,
): VersionRow | null {
  if (!authorId) return null;
  return (
    current.drafts?.find(
      (draft) => draft.state === 'proposed' && draft.createdBy === authorId,
    ) ?? null
  );
}

/** The draft: the rule fields of the version in force (the kind's template while none is), with the note. */
export function signOffBody(rule: SignOffRule, current: CurrentView): object {
  const body = current.inForce?.body ?? plantPolicy(rule.kind).template();
  return { ...rule.fields(body), notes: SIGN_OFF_NOTE };
}

async function signOff(ctx: TrainContext, rule: SignOffRule): Promise<void> {
  const label = `plant rule ${plantPolicy(rule.kind).label}`;
  const current = await ctx
    .as('reza')
    .get<CurrentView>(`/v2/policy-versions/current?kind=${rule.kind}`);
  if (!needsSignOff(current)) {
    ctx.tally.kept(label);
    return;
  }
  ctx.tally.add(label, 1, 0, 'signed off from now (go-live gate)');
  if (ctx.dryRun) return;
  const draft =
    reusableDraft(current, ctx.ids.users.get('reza')) ??
    (await ctx
      .as('reza')
      .post<VersionRow>(rule.path, signOffBody(rule, current), label));
  await ctx
    .as('maryam')
    .post(`/v2/policy-versions/${draft.id}/approve`, {}, `approve ${label}`);
}

export async function seedPlantRules(ctx: TrainContext): Promise<void> {
  for (const rule of PLANT_RULE_SIGN_OFFS) await signOff(ctx, rule);
}
