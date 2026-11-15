import type { SourceAuthorityVersionView } from '@/api/v2/types/source-authority';
import { effectiveFromText, policyNoteText } from '@/features/ux-kit/format/built-in-default';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { actorText, useUserNames } from '@/features/ux-kit/labels';
import { APPROVAL_VERSION_TONES, approvalVersionStateOf, type ApprovalVersionState } from '@/features/ux-kit/labels/approval-version-state';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { selfDecisionKindOf } from '@/features/ux-kit/self-decision-kind';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { PolicySources } from './policy-sources';
import { VersionActions } from './version-actions';

/** One word per state (page 58 ruling 7); "Approved" alone never shows. */
const STATE_WORDS: Readonly<Record<ApprovalVersionState, string>> = {
  waiting: 'Waiting for production accounting',
  in_force: 'In force',
  approved_future: 'Approved, not yet in force',
  ended: 'Ended',
  rejected: 'Rejected',
  retired: 'Retired',
};

type Short = (iso: string | null | undefined) => string;

/** The version a draft was based on (`basedOnId`): its number and its scope. */
export interface VersionBasis {
  version: number;
  unitId: string | null;
}

export interface VersionCardProps {
  version: SourceAuthorityVersionView;
  timezone: string;
  /** the version listed as this one's basis, to say "from version n"; absent when not listed */
  basedOn?: VersionBasis;
  /** the chosen unit, when this plant-wide version is in force for the plant but the unit has its own (ruling 8) */
  notUsedFor?: string;
}

function VersionHead({ version, short }: { version: SourceAuthorityVersionView; short: Short }) {
  const state = approvalVersionStateOf(version);
  const tone = APPROVAL_VERSION_TONES[state];
  return (
    <header className="flex flex-wrap items-center gap-2">
      <h3 className="font-medium">Version {version.version}</h3>
      <StatusBadge tone="neutral" data-testid="authority-scope-badge">{version.unitId ? 'This unit' : 'Whole plant'}</StatusBadge>
      <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="authority-state">{STATE_WORDS[state]}</StatusBadge>
      {version.state === 'approved' && (
        <span className="text-xs text-muted-foreground" data-testid="authority-interval">
          {`${effectiveFromText(version.effectiveFrom, (iso) => `From ${short(iso)}`)} · ${version.effectiveTo ? `until ${short(version.effectiveTo)}` : 'no end'}`}
        </span>
      )}
    </header>
  );
}

/** "from version 1"; "from the whole-plant version 1" when the basis has another scope than the version (UI review 58.1). */
function basisText(version: SourceAuthorityVersionView, basis: VersionBasis): string {
  if ((basis.unitId === null) === (version.unitId === null)) return `from version ${basis.version}`;
  return basis.unitId === null ? `from the whole-plant version ${basis.version}` : `from version ${basis.version} of this unit`;
}

/** "Drafted by Mina · 18 Oct 15:59 · approved by Sara · 18 Oct 16:20 · from version 1" (ruling 9, Ask 58.1). */
function Decision({ version, short, basedOn }: { version: SourceAuthorityVersionView; short: Short; basedOn?: VersionBasis }) {
  const users = useUserNames();
  const decidedBy = version.approvedBy ?? version.rejectedBy;
  const decidedAt = version.approvedAt ?? version.rejectedAt;
  const verb = version.state === 'rejected' ? 'rejected' : 'approved';
  const parts = [`Drafted by ${actorText({ id: version.createdBy }, users.nameOf)} · ${short(version.createdAt)}`];
  if (decidedBy) parts.push(`${verb} by ${users.nameOf(decidedBy)}${decidedAt ? ` · ${short(decidedAt)}` : ''}${version.rejectionReason ? `: ${version.rejectionReason}` : ''}`);
  if (basedOn) parts.push(basisText(version, basedOn));
  return (
    <p className="text-xs text-muted-foreground" data-testid="authority-decision">
      {`${parts.join(' · ')} `}
      <SelfDecisionBadge selfDecided={version.selfDecided} kind={selfDecisionKindOf(version.state)} />
    </p>
  );
}

/**
 * One source priority version as a part of the Versions card (page 58 rulings 7–9, 13), with no frame of its own: the
 * head (version, scope, state, interval), "Not used for <unit>" when the unit has its own, the ranked sources and the
 * boundary line, who drafted and decided it and when, the backdate, the note and the decisions.
 */
export function VersionCard({ version, timezone, basedOn, notUsedFor }: VersionCardProps) {
  const { shortDateTime } = useShortForms(timezone);
  return (
    <article
      id={`source-authority-version-${version.id}`}
      className="scroll-mt-24 space-y-2 border-t pt-3 text-sm first:border-t-0 first:pt-0"
      data-testid="authority-version"
      data-state={version.state}
      data-in-force={version.inForce}
      data-highlight-label={`version ${version.version}`}
    >
      <VersionHead version={version} short={shortDateTime} />
      {notUsedFor && <p className="text-xs text-muted-foreground" data-testid="authority-not-used">{`Not used for ${notUsedFor}: this unit has its own version.`}</p>}
      <PolicySources policy={version.policy} />
      <Decision version={version} short={shortDateTime} basedOn={basedOn} />
      {/* secondary facts in the decision line's muted look, so the sources and boundary lead (UI review 58.3) */}
      {version.requestedEffectiveFrom && (
        <p className="text-xs text-muted-foreground" data-testid="authority-backdate">
          {`Commissioning backdate to ${shortDateTime(version.requestedEffectiveFrom)}${version.backdateReason ? `: ${version.backdateReason}` : ''}`}
        </p>
      )}
      {version.notes && (
        <p className="text-xs text-muted-foreground" data-testid="authority-note">
          {policyNoteText(version.notes)}
        </p>
      )}
      <VersionActions version={version} />
    </article>
  );
}
