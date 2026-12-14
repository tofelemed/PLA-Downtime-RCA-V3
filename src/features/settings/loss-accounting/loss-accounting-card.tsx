import { useState } from 'react';
import { useLossAccountingInForce, useLossAccountingVersions } from '@/api/v2/queries/loss-accounting';
import type { LossAccountingInForceView, LossAccountingPolicyView } from '@/api/v2/types/loss-accounting';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { isPolicyNotApproved } from '@/features/ux-kit/errors/policy-not-approved';
import { isBuiltInDefaultStart } from '@/features/ux-kit/format/built-in-default';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { Section } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { CardEditButton } from '../card-edit-button';
import { CardHeadEnd } from '../card-head-end';
import { FactList } from '../fact-list';
import { lossAccountingHelp } from '../settings-help';
import { LossAccountingFacts } from './loss-accounting-facts';
import { LossAccountingDialog } from './loss-accounting-form';
import { LOSS_ACCOUNTING_SEED_DEFAULT } from './loss-accounting-model';
import { LossAccountingVersionsDialog, VersionRow } from './loss-accounting-versions';
import { AllVersionsButton } from './all-versions-button';

const TITLE = 'Loss accounting';
const NOT_APPROVED = 'No approved version yet: approve the proposed version, or propose one.';
const CANNOT_DRAFT = 'Only the plant or integration administrator or production accounting can propose a change.';

/**
 * The version in force: its facts, then the row "Version | 2 · in force since 27 Oct 00:00 · All versions" in the same
 * list (page 62 ruling 7). The seeded default reads "1 · in force from the start", never its 1970 sentinel (62.2).
 */
function InForce({ inForce, onVersions }: { inForce: LossAccountingInForceView; onVersions: () => void }) {
  const { timezone } = usePlantTimezone();
  const { shortDateTime } = useShortForms(timezone);
  const since = isBuiltInDefaultStart(inForce.effectiveFrom) ? 'in force from the start' : `in force since ${shortDateTime(inForce.effectiveFrom)}`;
  const version = (
    <>
      {`${inForce.version} · ${since}`}
      <AllVersionsButton onClick={onVersions} />
    </>
  );
  return (
    <div data-testid="loss-in-force">
      <LossAccountingFacts policy={inForce.policy} extra={[['Version', version]]} />
    </div>
  );
}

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

/** The body: the version in force and the proposed ones, or with none approved the proposed ones and the history row. */
function LossBody({ card, onVersions }: { card: LossCardState; onVersions: () => void }) {
  const { inForce, versions } = card;
  if (card.notApproved) {
    return (
      <DataState state={dataStateOf(versions)} error={versions.error} onRetry={() => void versions.refetch()}>
        <div className="space-y-3 text-sm">
          <FactList facts={[['Version', <>None approved<AllVersionsButton onClick={onVersions} /></>]]} />
          <Proposed />
        </div>
      </DataState>
    );
  }
  return (
    <DataState state={dataStateOf(inForce)} error={inForce.error} onRetry={() => void inForce.refetch()}>
      {inForce.data?.policy && (
        <div className="space-y-3 text-sm">
          <InForce inForce={inForce.data} onVersions={onVersions} />
          <Proposed />
        </div>
      )}
    </DataState>
  );
}

/**
 * Loss accounting rules, "Loss accounting" (owner 14 Dec 2026): the version in force as label/value rows, a proposed
 * version open with "Review and decide ↗" for approvers, "Propose change" at the end of the head (closed with the reason
 * for a reader who may not draft) and "All versions" in the Version row. With no approved version yet (422
 * POLICY_NOT_APPROVED) the "!" says so and the proposed draft, the history and the proposal still show (B3). Every rule
 * (roles, separation of duties, which version is in force) is the server's.
 */
export function LossAccountingCard() {
  const card = useLossCardState();
  const { canEditLossAccounting } = useCapabilities();
  const [changing, setChanging] = useState(false);
  const [listing, setListing] = useState(false);
  const notice = card.notApproved ? <WarnGlyph text={NOT_APPROVED} testId="loss-not-approved" /> : undefined;
  const propose = card.base ? (
    <CardEditButton text="Propose change" label="Propose change to loss accounting" blockedReason={canEditLossAccounting ? null : CANNOT_DRAFT} onClick={() => setChanging(true)} testId="loss-change" />
  ) : undefined;
  return (
    <Section framed id="loss-accounting" title={TITLE} actions={<CardHeadEnd title={TITLE} help={lossAccountingHelp()} notice={notice}>{propose}</CardHeadEnd>} attributes={{ 'data-testid': 'plant-loss-accounting' }}>
      <LossBody card={card} onVersions={() => setListing(true)} />
      {listing && <LossAccountingVersionsDialog onClose={() => setListing(false)} />}
      {changing && card.base && <LossAccountingDialog base={card.base} onClose={() => setChanging(false)} />}
    </Section>
  );
}
