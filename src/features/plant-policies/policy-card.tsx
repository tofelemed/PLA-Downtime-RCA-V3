import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePolicyCurrent } from '@/api/v2/queries/plant-policies';
import type { PlantPolicyKind, PolicyCurrentView, PolicyVersionView } from '@/api/v2/types/plant-policies';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { FactList } from '@/features/settings/fact-list';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { isBuiltInDefaultStart } from '@/features/ux-kit/format/built-in-default';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import type { Body } from './model/policy-body';
import { canDraftPolicy, POLICY_KINDS } from './model/policy-kinds';
import { policyTemplate } from './model/policy-templates';
import { PendingPolicyVersions } from './pending-policy-versions';
import { UnitPendingPolicyVersions } from './unit-pending-policy-versions';
import { PolicyApproverLine } from './policy-approver-line';
import { PolicyDraftDialog } from './policy-draft-dialog';
import { usePolicyFacts } from './use-policy-facts';

/** "Signed off" when a person approved the version in force; "Built-in default" for a seeded or migrated one (N2). */
function SignOffBadge({ signedOff }: { signedOff: boolean }) {
  const tone = signedOff ? 'success' : 'neutral';
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="policy-sign-off">
      {signedOff ? 'Signed off' : 'Built-in default'}
    </StatusBadge>
  );
}

/** The version in force as facts, its version row, the sign-off badge and who approved it. */
function InForceFacts({ version }: { version: PolicyVersionView }) {
  const factsOf = usePolicyFacts(version.kind);
  const { timezone } = usePlantTimezone();
  const { shortDateTime } = useShortForms(timezone);
  const since = isBuiltInDefaultStart(version.effectiveFrom) ? 'in force from the start' : `in force since ${shortDateTime(version.effectiveFrom)}`;
  return (
    <div className="space-y-2" data-testid="policy-in-force">
      <FactList facts={[...factsOf(version.body), ['Version', `${version.version} · ${since}`]]} testId="policy-facts" />
      <div className="flex flex-wrap items-center gap-2">
        <SignOffBadge signedOff={version.signedOff} />
        <PolicyApproverLine version={version} />
      </div>
    </div>
  );
}

/** No approved version: the rule is not configured; a new plant's template draft is listed below for sign-off (N4). */
function NotInForce({ hasDrafts, fromTemplate }: { hasDrafts: boolean; fromTemplate: boolean }) {
  return (
    <p className="text-muted-foreground" data-testid="policy-not-in-force">
      No version has been approved yet, so this rule is not configured.
      {hasDrafts && ' Approve the draft below to put it in force.'}
      {fromTemplate && ' New version starts a draft from the standard template; a second person approves it.'}
    </p>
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

/** Where a rule that is not drafted here is changed (RCA triggers). */
function EditElsewhere({ href, label }: { href: string; label: string }) {
  return (
    <Link to={href} className="text-sm font-medium text-action-primary hover:underline" data-testid="policy-edit-link">
      Change on the {label} page
      <ExitGlyph />
    </Link>
  );
}

/**
 * One plant rule (Plant settings, P6): the approved version in force, its pending drafts with their decisions, and
 * "New version" for the kind's writers. Every rule (roles, separation of duties, stale drafts) is the server's; the card
 * only hides what the server would refuse.
 */
export function PolicyCard({ kind, unitId }: { kind: PlantPolicyKind; unitId: string | null }) {
  const current = usePolicyCurrent(kind, unitId);
  const { roles } = useCapabilities();
  const [drafting, setDrafting] = useState(false);
  const definition = POLICY_KINDS[kind];
  const { inForce, drafts, base } = cardState(kind, current.data);
  const canDraft = base !== null && canDraftPolicy(kind, roles);
  return (
    <DataState state={dataStateOf(current)} error={current.error} onRetry={() => void current.refetch()}>
      <div className="space-y-3 text-sm">
        {inForce ? <InForceFacts version={inForce} /> : <NotInForce hasDrafts={drafts > 0} fromTemplate={canDraft} />}
        <PendingPolicyVersions kind={kind} unitId={unitId} />
        <UnitPendingPolicyVersions kind={kind} shown={unitId === null} />
        {canDraft && (
          <Button size="sm" onClick={() => setDrafting(true)} data-testid="policy-new-version">
            New version
          </Button>
        )}
        {definition.editHref && <EditElsewhere href={definition.editHref} label={definition.label} />}
        {base && <PolicyDraftDialog open={drafting} kind={kind} base={base} unitId={unitId} onDone={() => setDrafting(false)} />}
      </div>
    </DataState>
  );
}
