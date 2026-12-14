import { useState } from 'react';
import { useLossAccountingInForce, useLossAccountingVersions } from '@/api/v2/queries/loss-accounting';
import type { LossAccountingPolicyView, LossAccountingVersionView } from '@/api/v2/types/loss-accounting';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { isPolicyNotApproved } from '@/features/ux-kit/errors/policy-not-approved';
import { useUserNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { CardEditButton } from '../card-edit-button';
import { RuleVersionBadge } from '../rule-version-badge';
import { lossAccountingHelp } from '../settings-help';
import { useVersionDetails } from '../use-version-details';
import { LossAccountingFacts } from './loss-accounting-facts';
import { LossAccountingDialog } from './loss-accounting-form';
import { LOSS_ACCOUNTING_SEED_DEFAULT } from './loss-accounting-model';
import { LossAccountingVersionsDialog, VersionRow } from './loss-accounting-versions';
import { AllVersionsButton } from './all-versions-button';

const TITLE = 'Loss accounting';
const NOT_APPROVED = 'No approved version yet: approve the proposed version, or propose one.';
const CANNOT_DRAFT = 'Only the plant or integration administrator or production accounting can propose a change.';

/** The versions waiting for approval, newest first, open under the facts with their decision link. */
function Proposed() {
  const versions = useLossAccountingVersions();
  const proposed = (versions.data?.items ?? []).filter((version) => version.state === 'proposed');
  if (proposed.length === 0) return null;
  return (
    <div className="space-y-3 rounded-md bg-surface-raised p-3" data-testid="loss-proposed">
      {proposed.map((version) => (
        <VersionRow key={version.id} version={version} />
      ))}
    </div>
  );
}

/** The card's reading: the version in force, or with none approved (422 POLICY_NOT_APPROVED) the versions list. */
function useLossCardState() {
  const inForce = useLossAccountingInForce();
  const versions = useLossAccountingVersions();
  const notApproved = isPolicyNotApproved(inForce.error);
  const items = versions.data?.items ?? [];
  const newest = items.find((version) => version.state === 'proposed') ?? items[0];
  // the seed default only stands in when the versions are known to be none, never for a failed read (review round 4)
  const draftBase: LossAccountingPolicyView | null = versions.data ? (newest?.policy ?? LOSS_ACCOUNTING_SEED_DEFAULT) : null;
  const base = notApproved ? draftBase : (inForce.data?.policy ?? null);
  return { inForce, versions, notApproved, base };
}

type LossCardState = ReturnType<typeof useLossCardState>;

/** The in-force version's row of the versions list, when the first page holds it: its word and who approved it. */
function inForceEntryFacts(entry: LossAccountingVersionView | undefined, nameOf: (id: string) => string) {
  if (!entry) return { word: 'In force', approver: null, approvedAt: null, selfDecided: false };
  const approver = entry.approvedBy ? nameOf(entry.approvedBy) : null;
  return { word: approver ? 'Signed off' : 'Built-in default', approver, approvedAt: entry.approvedAt, selfDecided: entry.selfDecided };
}

/**
 * The version badge in the card head (owner 14 Dec 2026): "v2 · Signed off" ("Built-in default" when no person approved
 * it) with when it came into force, who approved it and the self-approval line on hover, read from the versions list;
 * with none approved, the waiting version's number and "Awaiting approval"; else nothing.
 */
function LossVersionBadge({ card }: { card: LossCardState }) {
  const users = useUserNames();
  const detailsOf = useVersionDetails();
  const items = card.versions.data?.items ?? [];
  const inForce = card.inForce.data;
  if (card.notApproved || !inForce) {
    const waiting = card.notApproved ? items.find((version) => version.state === 'proposed') : undefined;
    return waiting ? <RuleVersionBadge version={waiting.version} word="Awaiting approval" details={[]} testId="loss-version-badge" /> : null;
  }
  const { word, ...approval } = inForceEntryFacts(items.find((version) => version.id === inForce.policyId), users.nameOf);
  return <RuleVersionBadge version={inForce.version} word={word} details={detailsOf({ effectiveFrom: inForce.effectiveFrom, ...approval })} testId="loss-version-badge" />;
}

/** The body: the rules in force and the proposed versions, or with none approved the proposed ones. */
function LossBody({ card }: { card: LossCardState }) {
  const { inForce, versions } = card;
  if (card.notApproved) {
    const none = (versions.data?.items ?? []).every((version) => version.state !== 'proposed');
    return (
      <DataState state={dataStateOf(versions)} error={versions.error} onRetry={() => void versions.refetch()}>
        <div className="space-y-3 text-sm">
          {none && <p className="text-muted-foreground">Not configured</p>}
          <Proposed />
        </div>
      </DataState>
    );
  }
  return (
    <DataState state={dataStateOf(inForce)} error={inForce.error} onRetry={() => void inForce.refetch()}>
      {inForce.data?.policy && (
        <div className="space-y-3 text-sm">
          <LossAccountingFacts policy={inForce.data.policy} testId="loss-in-force" />
          <Proposed />
        </div>
      )}
    </DataState>
  );
}

/**
 * Loss accounting rules, "Loss accounting" (owner 14 Dec 2026): the rules in force as label/value rows and the version as
 * one badge in the head; a proposed version open with "Review and decide ↗" for approvers; "All versions" and "Propose
 * change" at the end of the head (the latter closed with the reason for a reader who may not draft). With no approved
 * version yet (422 POLICY_NOT_APPROVED) the "!" says so and the proposed draft, the history and the proposal still show
 * (B3). Every rule (roles, separation of duties, which version is in force) is the server's.
 */
export function LossAccountingCard({ className }: { className?: string }) {
  const card = useLossCardState();
  const { canEditLossAccounting } = useCapabilities();
  const [changing, setChanging] = useState(false);
  const [listing, setListing] = useState(false);
  const notice = card.notApproved ? <WarnGlyph text={NOT_APPROVED} testId="loss-not-approved" /> : undefined;
  const actions = (
    <>
      <AllVersionsButton onClick={() => setListing(true)} />
      {card.base && (
        <CardEditButton text="Propose change" label="Propose change to loss accounting" blockedReason={canEditLossAccounting ? null : CANNOT_DRAFT} onClick={() => setChanging(true)} testId="loss-change" />
      )}
    </>
  );
  return (
    <Section
      framed
      id="loss-accounting"
      title={TITLE}
      headingLevel={3}
      actionsBesideHelp
      className={className}
      titleAside={<LossVersionBadge card={card} />}
      help={lossAccountingHelp()}
      notices={notice}
      actions={actions}
      attributes={{ 'data-testid': 'plant-loss-accounting' }}
    >
      <LossBody card={card} />
      {listing && <LossAccountingVersionsDialog onClose={() => setListing(false)} />}
      {changing && card.base && <LossAccountingDialog base={card.base} onClose={() => setChanging(false)} />}
    </Section>
  );
}
