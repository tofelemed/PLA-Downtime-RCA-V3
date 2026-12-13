import type { ReactNode } from 'react';
import { useChangeProposals } from '@/api/v2/queries/period-overview';
import { useProposalDecision, useProposeCorrection } from '@/api/v2/queries/period-workflow';
import type { ChangeProposalView, ReconciliationView } from '@/api/v2/types/reconciliation';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { CHANGE_PROPOSAL_STATE_LABELS, CHANGE_PROPOSAL_TONES, labelOf } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { EditorProblem } from '../editor/editor-problem';
import { useCommandProblem } from '../hooks/use-command-problem';
import { periodRefOf } from '../hooks/use-draft-editor';
import { correctionDialogText, proposalPathOpen } from '../model/month-lock';
import { proposalTriggersText } from '../model/proposal-labels';
import { EVIDENCE_LABELS } from '../model/line-evidence';
import { ProposeCorrectionDialog, type CorrectionDraft } from './propose-correction-dialog';
import { ProposalCodingChanges } from './proposal-coding-changes';
import { ProposalComparison } from './proposal-comparison';
import { ProposalValues } from './proposal-values';
import { ReasonConfirm } from './reason-confirm';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { FocusedListNotice } from '@/features/ux-kit/focused-list-notice';
import { useAnchorFocus } from '@/features/ux-kit/use-anchor-focus';
import { pageListState, useSeekAnchor } from '@/features/ux-kit/use-seek-anchor';
import { plural } from '@/features/ux-kit/format/plural';
import { Button } from '@/features/ux-kit/controls/button';

export interface ChangeProposalsPanelProps {
  view: ReconciliationView;
  timezone: string;
}

/** The proposal's state as tone, glyph and word: open waits (info, never red), accepted is done (page 10 ruling 23). */
function ProposalState({ state }: { state: string }) {
  const tone = toneOf(CHANGE_PROPOSAL_TONES, state);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="proposal-state">
      {labelOf(CHANGE_PROPOSAL_STATE_LABELS, state)}
    </StatusBadge>
  );
}

function ManualDetail({ p }: { p: ChangeProposalView }) {
  if (!p.manual) return null;
  return (
    <div className="text-xs" data-testid="manual-proposal">
      <p>{p.manual.reason}</p>
      <p className="text-muted-foreground">
        Evidence: {EVIDENCE_LABELS[p.manual.evidenceType] ?? p.manual.evidenceType} · {p.manual.evidenceRef}
      </p>
    </div>
  );
}

/** One change proposal with its before / after and, for an approver who may decide it, accept / dismiss. */
export function ChangeProposalCard({ p, timezone, decide }: { p: ChangeProposalView; timezone: string; decide: ((p: ChangeProposalView, d: 'accept' | 'dismiss', reason: string) => Promise<unknown>) | null }) {
  const { number } = useNumberFormat();
  return (
    <div id={`change-proposal-${p.id}`} className="scroll-mt-24 space-y-1 rounded-md border p-2" data-testid="change-proposal" data-state={p.state} data-highlight-label="the change proposal">
      <div>
        <ProposalState state={p.state} /> <span data-testid="proposal-triggers">{proposalTriggersText(p)}</span> · <PlantTime iso={p.createdAt} tz={timezone} short />
      </div>
      <ManualDetail p={p} />
      <ProposalValues p={p} />
      <ProposalCodingChanges p={p} />
      <ProposalComparison p={p} />
      {p.affectedReports.length > 0 && <p className="text-xs">Affects {plural(p.affectedReports.length, 'earlier export', 'earlier exports', number)} of the approved figures.</p>}
      {p.state === 'open' && !decide && p.manual && <p className="text-xs text-muted-foreground">Waiting for another approver to decide.</p>}
      {p.state === 'open' && decide && (
        <div className="flex flex-wrap gap-2">
          <ReasonConfirm trigger="Accept (new revision)…" triggerTestId="proposal-accept" triggerVariant="default" triggerSize="sm" title="Accept this change?" description="A new draft revision is opened with the new inputs; the approved figures stay until it is approved." confirmLabel="Accept change" onConfirm={(reason) => decide(p, 'accept', reason)} />
          <ReasonConfirm trigger="Dismiss…" triggerTestId="proposal-dismiss" triggerSize="sm" title="Dismiss this change?" description="The approved figures stay as they are." confirmLabel="Dismiss change" onConfirm={(reason) => decide(p, 'dismiss', reason)} />
        </div>
      )}
    </div>
  );
}

const DIRECT_ID = 'correction-direct-reason';

/** An open month's approved period is corrected by reopening it: the button stays, closed, and says so on hover. */
function DirectCorrection() {
  return (
    <>
      <Button size="sm" variant="secondary" disabled aria-describedby={DIRECT_ID} data-testid="propose-correction">
        Propose a correction…
      </Button>
      <p id={DIRECT_ID} className="sr-only" data-testid="correction-direct">
        The month is open: use “Reopen for revision…” instead.
      </p>
    </>
  );
}

/** The approved revision is current and no proposal is open: a correction may be proposed (where the month allows). */
const isCorrectable = (view: ReconciliationView): boolean =>
  view.publishedRevision !== null && view.revision.lifecycle === 'approved' && !view.openProposalId;

/** The card-head action of an approved period: the dialog where the month allows it, else the closed button. */
const correctionAction = (canPropose: boolean, dialog: ReactNode): ReactNode => (canPropose ? dialog : <DirectCorrection />);

/**
 * Late corrections of an approved period: before / after from the server; accept opens a revision,
 * dismiss keeps the approval. Revision approvers decide — never the proposer of a manual correction (SME R4),
 * so the proposer does not see the decision controls. Production accounting and plant management propose a
 * correction of a closing or locked month's period from the card head; on an open month the button is closed and
 * says why (the server refuses one, MONTH_OPEN). No help, no explanatory text (owner P02).
 */
export function ChangeProposalsPanel({ view, timezone }: ChangeProposalsPanelProps) {
  const { canApproveRevisions, canProposeCorrections, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  const anchor = useAnchorFocus('change-proposal-');
  const proposals = useChangeProposals(view.periodId, anchor.focus);
  const decision = useProposalDecision();
  const proposal = useProposeCorrection();
  const { problem, track } = useCommandProblem();
  const decide = (p: ChangeProposalView, d: 'accept' | 'dismiss', reason: string) =>
    track(decision.submit({ period: periodRefOf(view), proposalId: p.id, decision: d, reason }));
  const propose = (draft: CorrectionDraft) =>
    track(proposal.submit({ period: periodRefOf(view), approvedRevision: view.publishedRevision ?? 0, ...draft }));
  const approvedNow = canProposeCorrections && isCorrectable(view);
  const canPropose = approvedNow && proposalPathOpen(view);
  const items = proposals.data?.items ?? [];
  useSeekAnchor(anchor, pageListState(proposals));
  const dialog = <ProposeCorrectionDialog onPropose={propose} description={correctionDialogText(view.monthClose, isSuperAdmin)} />;
  const action = approvedNow ? correctionAction(canPropose, dialog) : undefined;
  return (
    <Section framed title="Change proposals" headingLevel={3} actions={action}>
      <div className="space-y-2 text-[13px]" data-testid="change-proposals">
        <FocusedListNotice anchor={anchor} what="proposals" />
        {proposals.isSuccess && items.length === 0 && <p className="text-muted-foreground">No change proposals</p>}
        {items.map((p) => (
          <ChangeProposalCard key={p.id} p={p} timezone={timezone} decide={canApproveRevisions && (isSuperAdmin || p.manual?.proposedBy !== userId) ? decide : null} />
        ))}
        {problem && <EditorProblem problem={problem} />}
      </div>
    </Section>
  );
}
