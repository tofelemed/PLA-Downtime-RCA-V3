import { useLossAccountingVersions } from '@/api/v2/queries/loss-accounting';
import type { LossAccountingVersionView } from '@/api/v2/types/loss-accounting';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { effectiveFromText } from '@/features/ux-kit/format/built-in-default';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { actorText, useUserNames } from '@/features/ux-kit/labels';
import { APPROVAL_VERSION_TONES } from '@/features/ux-kit/labels/approval-version-state';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { selfDecisionKindOf } from '@/features/ux-kit/self-decision-kind';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, type StatusTone } from '@/features/ux-kit/status-tone';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { LossAccountingVersionActions } from './loss-accounting-version-actions';
import { useLossAccountingSummary } from './use-loss-accounting-summary';

/**
 * The state as a badge (page 62 ruling 8): In force success, approved and rejected neutral; a proposed version reads
 * "Proposed" in the shared waiting tone (info, with its glyph), as the inbox and its approval page say it (fix round 6).
 */
function stateOf(version: LossAccountingVersionView): { tone: StatusTone; word: string } {
  if (version.inForce) return { tone: 'success', word: 'In force' };
  if (version.state === 'proposed') return { tone: APPROVAL_VERSION_TONES.waiting, word: 'Proposed' };
  return { tone: 'neutral', word: version.state === 'rejected' ? 'Rejected' : 'Approved' };
}

function VersionBadge({ version }: { version: LossAccountingVersionView }) {
  const { tone, word } = stateOf(version);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {word}
    </StatusBadge>
  );
}

/** "Drafted by Mina · 13 Nov 10:42 · approved by Reza", the reason, the self-decision flag; short plant dates. */
function Decision({ version, shortDateTime }: { version: LossAccountingVersionView; shortDateTime: (iso: string) => string }) {
  const users = useUserNames();
  const decidedBy = version.approvedBy ?? version.rejectedBy;
  return (
    <p className="text-xs text-muted-foreground">
      Drafted by {actorText({ id: version.createdBy }, users.nameOf)} · {shortDateTime(version.createdAt)}
      {decidedBy && ` · ${version.state === 'rejected' ? 'rejected' : 'approved'} by ${users.nameOf(decidedBy)}`}
      {version.rejectionReason && `: ${version.rejectionReason}`}{' '}
      <SelfDecisionBadge selfDecided={version.selfDecided} kind={selfDecisionKindOf(version.state)} />
    </p>
  );
}

/** One version: number, badge, "From …" when approved but not in force, the summary, who and when, the decisions. */
export function VersionRow({ version }: { version: LossAccountingVersionView }) {
  const { timezone } = usePlantTimezone();
  const { shortDateTime } = useShortForms(timezone);
  const summaryOf = useLossAccountingSummary();
  return (
    <article className="space-y-1.5 border-t pt-3 text-sm first:border-t-0 first:pt-0" data-testid="loss-version" data-state={version.state} data-in-force={version.inForce}>
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="font-medium">Version {version.version}</h3>
        <VersionBadge version={version} />
        {version.state === 'approved' && !version.inForce && (
          <span className="text-xs text-muted-foreground">{effectiveFromText(version.effectiveFrom, (iso) => `From ${shortDateTime(iso)}`)}</span>
        )}
      </header>
      <p>{summaryOf(version.policy)}</p>
      <Decision version={version} shortDateTime={shortDateTime} />
      {version.requestedEffectiveFrom && (
        <p className="text-xs">
          Commissioning backdate to {shortDateTime(version.requestedEffectiveFrom)}
          {version.backdateReason && `: ${version.backdateReason}`}
        </p>
      )}
      <LossAccountingVersionActions version={version} />
    </article>
  );
}

/** The plant's loss accounting versions, newest first, each framed by a rule (no boxes). */
function LossAccountingVersions() {
  const versions = useLossAccountingVersions();
  const items = versions.data?.items ?? [];
  return (
    <DataState state={dataStateOf(versions)} error={versions.error} onRetry={() => void versions.refetch()}>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-testid="loss-versions-empty">No version yet; the plant default applies.</p>
      ) : (
        <div className="space-y-3" data-testid="loss-versions">
          {items.map((version) => (
            <VersionRow key={version.id} version={version} />
          ))}
        </div>
      )}
    </DataState>
  );
}

/** "All versions" of loss accounting in a compact dialog (owner 14 Dec 2026), newest first. */
export function LossAccountingVersionsDialog({ onClose }: { onClose: () => void }) {
  return (
    <DialogShell open onOpenChange={(next) => !next && onClose()} size="md" title="Loss accounting versions" testId="loss-versions-dialog">
      <LossAccountingVersions />
    </DialogShell>
  );
}
