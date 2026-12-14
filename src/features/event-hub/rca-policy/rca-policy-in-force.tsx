import { Link } from 'react-router-dom';
import { usePolicyCurrent } from '@/api/v2/queries/plant-policies';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PendingPolicyVersions } from '@/features/plant-policies/pending-policy-versions';
import { Button } from '@/features/ux-kit/controls/button';
import { isBuiltInDefaultStart } from '@/features/ux-kit/format/built-in-default';
import { Section } from '@/features/ux-kit/page-layout';
import { SELF_APPROVED_LINE } from '@/features/ux-kit/self-decision-kind';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { useEventHubEnv } from '../use-event-hub-env';
import { PolicyFactList } from './policy-fact-list';
import { PolicyRuleCards, type ProposeOf } from './policy-rule-cards';
import { ProposeButton } from './propose-button';
import type { RcaPolicyVersion } from './rca-policy-api';
import { policyHref, WHOLE_PLANT, type PolicyScope } from './rca-policy-scope';
import { usePolicyFormat } from './use-policy-format';

/** Why a reader's Propose is closed (owner 13 Dec 2026: the reason on hover). */
export const PROPOSE_BLOCKED = 'Manager approvers change the RCA triggers.';

/** The scope select, left in the version card's head: "Whole plant" or a unit, named by its options. */
function ScopeSelect({ scope, onChange }: { scope: PolicyScope; onChange: (unitId: string | null) => void }) {
  const env = useEventHubEnv();
  const options = ['', ...env.units.map((unit) => unit.id)];
  return <BandSelect id="rca-policy-scope" label="Applies to" value={scope.unitId ?? ''} options={options} labelOf={(id) => (id ? env.unitName(id) : WHOLE_PLANT)} onChange={(id) => onChange(id || null)} />;
}

/** The version card's rows: which version, since when, and where it applies (a unit may follow the plant's). */
function VersionFacts({ policy, scope }: { policy: RcaPolicyVersion; scope: PolicyScope }) {
  const { at } = usePolicyFormat();
  const inherited = scope.unitId !== null && policy.unitId === null;
  const since = isBuiltInDefaultStart(policy.effectiveFrom) ? 'From the start' : `Since ${at(policy.effectiveFrom)}`;
  return (
    <PolicyFactList
      testId="rca-policy-version"
      rows={[
        { key: 'version', label: 'Version', value: `Version ${policy.version}` },
        { key: 'since', label: 'In force', value: since },
        { key: 'scope', label: 'Applies to', value: inherited ? `${WHOLE_PLANT} (${scope.name} has no version of its own)` : scope.name },
      ]}
    />
  );
}

/**
 * The version card's "!" when a SuperAdmin approved its own draft (owner 14 Dec 2026: one line on hover, no paragraph): the flag is the server's, on the plant-rule view of the
 * same version (`policy-versions/current`, the read the pending drafts below already make).
 */
function SelfApprovedNotice({ policy }: { policy: RcaPolicyVersion }) {
  const current = usePolicyCurrent('rca_policy', policy.unitId);
  const inForce = current.data?.inForce;
  if (!inForce || inForce.id !== policy.id || !inForce.selfDecided) return null;
  return <WarnGlyph text={SELF_APPROVED_LINE} testId="rca-policy-self-approved" />;
}

export interface InForceViewProps {
  policy: RcaPolicyVersion;
  scope: PolicyScope;
  onScope: (unitId: string | null) => void;
}

/**
 * In force (owner 14 Dec 2026): the version card (scope on the left of its head, Version history at its end), the
 * versions awaiting approval, then the rule cards as label + value rows, each with its Propose at the head's end.
 */
export function InForceView({ policy, scope, onScope }: InForceViewProps) {
  const { canManageRcaPolicies } = useCapabilities();
  const history = (
    <Button size="sm" variant="secondary" asChild>
      <Link to={policyHref(scope.unitId, { view: 'history' })}>Version history</Link>
    </Button>
  );
  const proposeOf: ProposeOf = (step, card) => (
    <ProposeButton label={`Propose a change to ${card}`} to={policyHref(scope.unitId, { view: 'new', step })} blockedReason={canManageRcaPolicies ? null : PROPOSE_BLOCKED} />
  );
  return (
    <div className="space-y-4">
      <Section
        framed
        title="Version in force"
        titleAside={<ScopeSelect scope={scope} onChange={onScope} />}
        notices={<SelfApprovedNotice policy={policy} />}
        actions={history}
        attributes={{ 'data-testid': 'rca-policy-version-card' }}
      >
        <VersionFacts policy={policy} scope={scope} />
      </Section>
      <PendingPolicyVersions kind="rca_policy" unitId={scope.unitId} headingLevel={2} />
      <PolicyRuleCards policy={policy} proposeOf={proposeOf} />
    </div>
  );
}
