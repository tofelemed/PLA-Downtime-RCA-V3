import type { SourceStatusMappingView } from '@/api/v2/types/status-mappings';
import { isBuiltInDefaultStart, BUILT_IN_DEFAULT_START, policyNoteText } from '@/features/ux-kit/format/built-in-default';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { resolvedActorText } from '@/features/ux-kit/labels/actor-labels';
import { APPROVAL_VERSION_TONES, approvalVersionStateOf, type ApprovalVersionState } from '@/features/ux-kit/labels/approval-version-state';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { MappingVersionActions } from './mapping-version-actions';

/** One word per state (page 57 ruling 7); "Approved" alone never shows. */
const STATE_WORDS: Readonly<Record<ApprovalVersionState, string>> = {
  waiting: 'Waiting for the source owner',
  in_force: 'In force',
  approved_future: 'Approved, not yet in force',
  ended: 'Ended',
  rejected: 'Rejected',
  retired: 'Retired',
};

type Short = (iso: string | null | undefined) => string;

function StateBadge({ version }: { version: SourceStatusMappingView }) {
  const state = approvalVersionStateOf(version);
  const tone = APPROVAL_VERSION_TONES[state];
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid={state === 'in_force' ? 'mapping-in-force' : 'mapping-state'}>
      {STATE_WORDS[state]}
    </StatusBadge>
  );
}

/** "From 1 Jan 03:30 · no end", "· until …", or the seeded start in words (page 57 rulings 8, 12). */
function intervalOf(version: SourceStatusMappingView, short: Short): string {
  const from = isBuiltInDefaultStart(version.effectiveFrom) ? BUILT_IN_DEFAULT_START : `From ${short(version.effectiveFrom)}`;
  return `${from} · ${version.effectiveTo ? `until ${short(version.effectiveTo)}` : 'no end'}`;
}

function RuleFacts({ version }: { version: SourceStatusMappingView }) {
  const side = (released: boolean) => version.statuses.filter((entry) => entry.released === released).map((entry) => entry.status);
  const list = (statuses: string[]) => (statuses.length > 0 ? statuses.map((status, i) => <code key={status} className="font-mono text-xs">{`${i > 0 ? ', ' : ''}${status}`}</code>) : 'None');
  return (
    <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2" data-testid="mapping-rules">
      <div className="flex flex-wrap gap-1">
        <dt className="text-muted-foreground">Released:</dt>
        <dd>{list(side(true))}</dd>
      </div>
      <div className="flex flex-wrap gap-1">
        <dt className="text-muted-foreground">Not released:</dt>
        <dd>{list(side(false))}</dd>
      </div>
    </dl>
  );
}

/** "Drafted by Diego Herrera · 15 Nov 08:42 · approved by David Chen · 15 Nov 11:24": who and when, as page 58 (UI review 57.5). */
function DecisionLine({ version, short }: { version: SourceStatusMappingView; short: Short }) {
  return (
    <p className="text-xs text-muted-foreground" data-testid="mapping-decision">
      Drafted by {resolvedActorText(version.createdBy, version.createdByName)}
      {version.createdAt && ` · ${short(version.createdAt)}`}
      {version.approvedAt && (
        <>
          {` · approved by ${resolvedActorText(version.approvedBy, version.approvedByName)} · ${short(version.approvedAt)} `}
          <SelfDecisionBadge selfDecided={version.selfDecided} />
        </>
      )}
    </p>
  );
}

function RetiredLine({ version, short }: { version: SourceStatusMappingView; short: Short }) {
  if (version.state !== 'retired' || !version.retiredAt) return null;
  const who = resolvedActorText(version.retiredBy ?? null, version.retiredByName ?? null);
  return <p className="text-xs" data-testid="mapping-retired">{`Retired by ${who} · ${short(version.retiredAt)}${version.retirementReason ? `: ${version.retirementReason}` : ''}`}</p>;
}

/**
 * One mapping version as a part of its source (page 57 rulings 7–10, 15), with no frame of its own: "Version n" and one
 * state badge, when it applies, the released and not-released statuses, who drafted and approved it and when, the note,
 * the commands, and who retired it and why. Its anchor `status-mapping-<id>` is the approvals inbox's deep link. Shared
 * with the approvals page's inline decision (page 42).
 */
export function MappingVersionCard({ version, timezone }: { version: SourceStatusMappingView; timezone: string }) {
  const { shortDateTime } = useShortForms(timezone);
  return (
    <div
      id={`status-mapping-${version.id}`}
      className="scroll-mt-24 space-y-2 border-t pt-3 text-sm first:border-t-0 first:pt-0"
      data-testid="mapping-version"
      data-state={version.state}
      data-in-force={version.inForce}
      data-highlight-label={`version ${version.version} of ${version.sourceSystem}`}
    >
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-medium">Version {version.version}</span>
        <StateBadge version={version} />
      </p>
      <p className="text-muted-foreground" data-testid="mapping-interval">{intervalOf(version, shortDateTime)}</p>
      <RuleFacts version={version} />
      <DecisionLine version={version} short={shortDateTime} />
      {version.notes && <p className="text-xs">{policyNoteText(version.notes)}</p>}
      <RetiredLine version={version} short={shortDateTime} />
      <MappingVersionActions version={version} />
    </div>
  );
}
