import { useState } from 'react';
import { usePolicyCurrent } from '@/api/v2/queries/plant-policies';
import type { PlantPolicyKind, PolicyCurrentView, PolicyVersionView } from '@/api/v2/types/plant-policies';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CardEditButton } from '@/features/settings/card-edit-button';
import { CardHeadEnd } from '@/features/settings/card-head-end';
import { FactList } from '@/features/settings/fact-list';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { isBuiltInDefaultStart } from '@/features/ux-kit/format/built-in-default';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { roleLabel } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import type { Body } from './model/policy-body';
import { policyHelp } from './model/policy-help';
import { canDraftPolicy, POLICY_KINDS } from './model/policy-kinds';
import { policyTemplate } from './model/policy-templates';
import { PendingPolicyVersions } from './pending-policy-versions';
import { UnitPendingPolicyVersions } from './unit-pending-policy-versions';
import { PolicyApproverLine } from './policy-approver-line';
import { PolicyDraftDialog } from './policy-draft-dialog';
import { usePolicyFacts } from './use-policy-facts';

const NOT_IN_FORCE = 'No version has been approved yet, so this rule is not configured.';
const DRAFT_WAITING = 'A draft waits for approval: decide it first.';

/** "Signed off" when a person approved the version in force; "Built-in default" for a seeded or migrated one (N2). */
function SignOffBadge({ signedOff }: { signedOff: boolean }) {
  const tone = signedOff ? 'success' : 'neutral';
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="policy-sign-off">
      {signedOff ? 'Signed off' : 'Built-in default'}
    </StatusBadge>
  );
}

/** The version in force as label/value rows, then its version and who approved it in the same list. */
function InForceFacts({ version }: { version: PolicyVersionView }) {
  const factsOf = usePolicyFacts(version.kind);
  const { timezone } = usePlantTimezone();
  const { shortDateTime } = useShortForms(timezone);
  const since = isBuiltInDefaultStart(version.effectiveFrom) ? 'in force from the start' : `in force since ${shortDateTime(version.effectiveFrom)}`;
  return (
    <div data-testid="policy-in-force">
      <FactList facts={[...factsOf(version.body), ['Version', `${version.version} · ${since}`], ['Approved by', <PolicyApproverLine key="approver" version={version} />]]} testId="policy-facts" />
    </div>
  );
}

/**
 * What a new version starts from: the version in force, else — with no draft waiting — the kind's contract template
 * (ruling 6.3a c3: it only prefills the form; nothing is written until the user sends the draft). Null: no new version.
 */
function draftBase(kind: PlantPolicyKind, inForce: PolicyVersionView | null, drafts: number): Body | null {
  if (inForce) return inForce.body;
  return drafts === 0 ? policyTemplate(kind) : null;
}

/** The card's reading of `policy-versions/current`: the version in force, how many drafts wait, and the draft base. */
function cardState(kind: PlantPolicyKind, data: PolicyCurrentView | undefined) {
  const inForce = data?.inForce ?? null;
  const drafts = data?.drafts.length ?? 0;
  return { inForce, drafts, base: data ? draftBase(kind, inForce, drafts) : null };
}

/** Why the reader may not propose a version here, or null: the kind's writer roles, then a waiting draft. */
function proposeBlockedReason(kind: PlantPolicyKind, roles: readonly string[], base: Body | null): string | null {
  if (!canDraftPolicy(kind, roles)) return `Only these roles can propose a change: ${POLICY_KINDS[kind].writers.map(roleLabel).join(', ')}.`;
  return base === null ? DRAFT_WAITING : null;
}

/** The head's action: "Propose change" (closed with its reason), or "Edit" on the page where the rule is written (RCA triggers). */
function HeadAction({ kind, base, onPropose }: { kind: PlantPolicyKind; base: Body | null; onPropose: () => void }) {
  const { roles } = useCapabilities();
  const definition = POLICY_KINDS[kind];
  if (definition.editHref) return <CardEditButton label={`Edit ${definition.label} on its page`} blockedReason={null} to={definition.editHref} testId="policy-edit-link" />;
  return <CardEditButton text="Propose change" label={`Propose change to ${definition.label}`} blockedReason={proposeBlockedReason(kind, roles, base)} onClick={onPropose} testId="policy-new-version" />;
}

/**
 * One plant rule (Loss accounting rules, P6; owner 14 Dec 2026): a framed card whose head reads the rule, its sign-off
 * badge, then "?" (formula rules only), "!" (not configured) and "Propose change" at the right end; the body is the
 * version in force as label/value rows and its pending drafts with their decisions. Every rule (roles, separation of
 * duties, stale drafts) is the server's; the card only closes what the server would refuse.
 */
export function PolicyCard({ kind, unitId }: { kind: PlantPolicyKind; unitId: string | null }) {
  const current = usePolicyCurrent(kind, unitId);
  const [drafting, setDrafting] = useState(false);
  const { label } = POLICY_KINDS[kind];
  const { inForce, base } = cardState(kind, current.data);
  const loaded = current.data !== undefined;
  const notice = loaded && !inForce ? <WarnGlyph text={NOT_IN_FORCE} testId="policy-not-in-force" /> : undefined;
  const action = loaded ? <HeadAction kind={kind} base={base} onPropose={() => setDrafting(true)} /> : undefined;
  return (
    <Section
      framed
      id={`plant-rule-${kind}`}
      title={label}
      titleAside={inForce ? <SignOffBadge signedOff={inForce.signedOff} /> : undefined}
      actions={<CardHeadEnd title={label} help={policyHelp(kind)} notice={notice}>{action}</CardHeadEnd>}
      attributes={{ 'data-testid': `plant-rule-${kind}` }}
    >
      <DataState state={dataStateOf(current)} error={current.error} onRetry={() => void current.refetch()}>
        <div className="space-y-3 text-sm">
          {inForce ? <InForceFacts version={inForce} /> : <p className="text-muted-foreground">Not configured</p>}
          <PendingPolicyVersions kind={kind} unitId={unitId} />
          <UnitPendingPolicyVersions kind={kind} shown={unitId === null} />
        </div>
      </DataState>
      {drafting && base && <PolicyDraftDialog kind={kind} base={base} unitId={unitId} onDone={() => setDrafting(false)} />}
    </Section>
  );
}
