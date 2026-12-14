import { useMicroStopPolicy } from '@/api/v2/queries/reliability-policies';
import type { MicroStopPolicyView } from '@/api/v2/types/reliability';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { isBuiltInDefaultStart, isSeedNote } from '@/features/ux-kit/format/built-in-default';
import { Section } from '@/features/ux-kit/page-layout';
import { CardHeadEnd } from '../shared/card-head-end';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { policyScopeText } from './policy-version-line';
import { PolicySummary, type PolicySummaryRow } from './policy-summary';
import { versionHelp } from './stop-policy-help';

const TITLE = 'Policy version';

/** The note truncates on one line, its whole text on hover and focus (UI review 51.5). */
function Note({ text }: { text: string }) {
  return (
    <span className="block truncate" title={text} tabIndex={0} data-testid="policy-note">
      {text}
    </span>
  );
}

/** Version, scope, start, the commissioning backdate with its reason (Ask 51.5) and a person's note, as label/value rows. */
function rowsOf(view: MicroStopPolicyView, unitId: string, format: ReliabilityFormat): PolicySummaryRow[] {
  const note = view.notes && !isSeedNote(view.notes) ? view.notes : null;
  return [
    { label: 'Version', value: format.number(view.version) },
    { label: 'Applies', value: policyScopeText(view, unitId) },
    { label: 'In force', value: isBuiltInDefaultStart(view.effectiveFrom) ? 'From the start' : `Since ${format.shortDateTime(view.effectiveFrom)}` },
    ...(view.requestedEffectiveFrom ? [{ label: 'Backdated to', value: format.shortDateTime(view.requestedEffectiveFrom) }] : []),
    ...(view.requestedEffectiveFrom && view.backdateReason ? [{ label: 'Reason for backdating', value: view.backdateReason }] : []),
    ...(note ? [{ label: 'Note', value: <Note text={note} /> }] : []),
  ];
}

/**
 * The policy version in force, said once for the three setting cards (page 51 rulings 8–10): one version of the policy
 * serves them all. With no approved OEE rules its state says "not configured" once and the setting cards stay away.
 */
export function PolicyVersionCard({ unitId, format, wide }: { unitId: string; format: ReliabilityFormat; wide: boolean }) {
  const policy = useMicroStopPolicy(unitId);
  return (
    <div className={wide ? 'lg:col-span-2' : undefined}>
      <Section framed title={TITLE} actions={<CardHeadEnd title={TITLE} help={versionHelp()} />} className="h-full" attributes={{ 'data-testid': 'policy-version-card' }}>
        <DataState state={dataStateOf(policy)} error={policy.error} onRetry={() => void policy.refetch()}>
          {policy.data && <PolicySummary rows={rowsOf(policy.data, unitId, format)} testId="policy-version-facts" />}
        </DataState>
      </Section>
    </div>
  );
}
