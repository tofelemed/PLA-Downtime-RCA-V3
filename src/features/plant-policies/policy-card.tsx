import { useState } from 'react';
import { usePolicyCurrent } from '@/api/v2/queries/plant-policies';
import type { PlantPolicyKind, PolicyCurrentView, PolicyVersionView } from '@/api/v2/types/plant-policies';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CardEditButton } from '@/features/settings/card-edit-button';
import { FactList } from '@/features/settings/fact-list';
import { RuleVersionBadge } from '@/features/settings/rule-version-badge';
import { useVersionDetails } from '@/features/settings/use-version-details';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { roleLabel, systemActorText, useUserNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import type { Body } from './model/policy-body';
import { policyHelp } from './model/policy-help';
import { canDraftPolicy, POLICY_KINDS } from './model/policy-kinds';
import { policyTemplate } from './model/policy-templates';
import { PendingPolicyVersions } from './pending-policy-versions';
import { UnitPendingPolicyVersions } from './unit-pending-policy-versions';
import { PolicyDraftDialog } from './policy-draft-dialog';
import { usePolicyFacts } from './use-policy-facts';

const NOT_IN_FORCE = 'No version has been approved yet, so this rule is not configured.';
const DRAFT_WAITING = 'A draft waits for approval: decide it first.';
/** the drafts under a grouped card's h3 title */
const PENDING_HEADING_LEVEL = 4;

/**
 * The version badge in the card head (owner 14 Dec 2026): "v2 · Signed off" ("Built-in default" for a seeded or migrated
 * version, N2) with when it came into force, who approved it (a person, else the service, N2) and the self-approval line
 * on hover; with none in force, the waiting draft's number and "Awaiting approval"; else nothing.
 */
function PolicyVersionBadge({ inForce, waiting }: { inForce: PolicyVersionView | null; waiting: PolicyVersionView | undefined }) {
  const users = useUserNames();
  const detailsOf = useVersionDetails();
  if (!inForce) return waiting ? <RuleVersionBadge version={waiting.version} word="Awaiting approval" details={[]} testId="policy-version" /> : null;
  const approver = inForce.approvedBy ? users.nameOf(inForce.approvedBy) : systemActorText(inForce.approvedByService);
  const details = detailsOf({ effectiveFrom: inForce.effectiveFrom, approver, approvedAt: inForce.approvedAt, selfDecided: inForce.selfDecided });
  return <RuleVersionBadge version={inForce.version} word={inForce.signedOff ? 'Signed off' : 'Built-in default'} details={details} testId="policy-version" />;
}

/** The version in force as label/value rows: the rule only (its version, approver and dates are the head badge's). */
function InForceFacts({ version }: { version: PolicyVersionView }) {
  const factsOf = usePolicyFacts(version.kind);
  return (
    <div data-testid="policy-in-force">
      <FactList facts={factsOf(version.body)} testId="policy-facts" />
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

/** The head's action: "Propose change", closed with its reason for a reader who may not propose. */
function HeadAction({ kind, base, onPropose }: { kind: PlantPolicyKind; base: Body | null; onPropose: () => void }) {
  const { roles } = useCapabilities();
  const { label } = POLICY_KINDS[kind];
  return <CardEditButton text="Propose change" label={`Propose change to ${label}`} blockedReason={proposeBlockedReason(kind, roles, base)} onClick={onPropose} testId="policy-new-version" />;
}

export interface PolicyCardProps {
  kind: PlantPolicyKind;
  unitId: string | null;
  /** opt-in: the card's span in its group's bento grid */
  className?: string;
}

/**
 * One plant rule (Loss accounting rules, P6; owner 14 Dec 2026): a framed card whose head reads the rule and its version
 * badge (details on hover), then "?" (formula rules only), "!" (not configured) and "Propose change" at the right end;
 * the body is the rule in force as label/value rows and its pending drafts with their decisions. Every rule (roles,
 * separation of duties, stale drafts) is the server's; the card only closes what the server would refuse.
 */
export function PolicyCard({ kind, unitId, className }: PolicyCardProps) {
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
      headingLevel={3}
      actionsBesideHelp
      className={className}
      titleAside={loaded ? <PolicyVersionBadge inForce={inForce} waiting={current.data?.drafts[0]} /> : undefined}
      help={policyHelp(kind)}
      notices={notice}
      actions={action}
      attributes={{ 'data-testid': `plant-rule-${kind}` }}
    >
      <DataState state={dataStateOf(current)} error={current.error} onRetry={() => void current.refetch()}>
        <div className="space-y-3 text-sm">
          {inForce ? <InForceFacts version={inForce} /> : <p className="text-muted-foreground">Not configured</p>}
          <PendingPolicyVersions kind={kind} unitId={unitId} headingLevel={PENDING_HEADING_LEVEL} />
          <UnitPendingPolicyVersions kind={kind} shown={unitId === null} headingLevel={PENDING_HEADING_LEVEL} />
        </div>
      </DataState>
      {drafting && base && <PolicyDraftDialog kind={kind} base={base} unitId={unitId} onDone={() => setDrafting(false)} />}
    </Section>
  );
}
