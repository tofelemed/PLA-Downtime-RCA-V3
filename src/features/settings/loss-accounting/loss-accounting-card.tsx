import { useState } from 'react';
import { useLossAccountingInForce, useLossAccountingVersions } from '@/api/v2/queries/loss-accounting';
import type { LossAccountingInForceView, LossAccountingPolicyView } from '@/api/v2/types/loss-accounting';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CardHelp } from '@/features/ux-kit/card-help';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { isPolicyNotApproved } from '@/features/ux-kit/errors/policy-not-approved';
import { EditorSheet } from '@/features/ux-kit/editor-sheet';
import { isBuiltInDefaultStart } from '@/features/ux-kit/format/built-in-default';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { lossChangeHelp } from '../settings-help';
import { LossAccountingFacts } from './loss-accounting-facts';
import { LossAccountingForm } from './loss-accounting-form';
import { LOSS_ACCOUNTING_SEED_DEFAULT } from './loss-accounting-model';
import { LossAccountingVersions, VersionRow } from './loss-accounting-versions';

/**
 * The version in force: its facts, then the row "Version | 2 · in force since 27 Oct 00:00" in the same list (page 62
 * ruling 7, UI review 62.4). The seeded default reads "1 · in force from the start", never its 1970 sentinel (62.2).
 */
function InForce({ inForce }: { inForce: LossAccountingInForceView }) {
  const { timezone } = usePlantTimezone();
  const { shortDateTime } = useShortForms(timezone);
  const since = isBuiltInDefaultStart(inForce.effectiveFrom) ? 'in force from the start' : `in force since ${shortDateTime(inForce.effectiveFrom)}`;
  return (
    <div data-testid="loss-in-force">
      <LossAccountingFacts policy={inForce.policy} extra={[['Version', `${inForce.version} · ${since}`]]} />
    </div>
  );
}

/** The versions waiting for approval, newest first (the list's order). */
function useProposedVersions() {
  const versions = useLossAccountingVersions();
  return (versions.data?.items ?? []).filter((version) => version.state === 'proposed');
}

/** A version waiting for approval, open under the one in force with its decisions (the decision sits where it is made). */
function Proposed() {
  const proposed = useProposedVersions();
  if (proposed.length === 0) return null;
  return (
    <div className="space-y-3 rounded-md bg-surface-raised p-3" data-testid="loss-proposed">
      {proposed.map((version) => (
        <VersionRow key={version.id} version={version} />
      ))}
    </div>
  );
}

/** B3: no approved version yet (422 POLICY_NOT_APPROVED) — a state to act on, not a failure. */
function NotApproved() {
  return (
    <p className="text-muted-foreground" data-testid="loss-not-approved">
      No approved version yet. Approve the proposed version, or draft one with Change….
    </p>
  );
}

/** Change… (drafters), Versions, the history and the change sheet, starting from `base` (the version in force or the proposed one). */
function LossActions({ base }: { base: LossAccountingPolicyView | null }) {
  const { canEditLossAccounting } = useCapabilities();
  const [changing, setChanging] = useState(false);
  const [listing, setListing] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {canEditLossAccounting && base && (
          <Button size="sm" onClick={() => setChanging(true)} data-testid="loss-change">
            Change…
          </Button>
        )}
        <Button size="sm" variant="outline" aria-expanded={listing} onClick={() => setListing((v) => !v)} data-testid="loss-versions-toggle">
          {listing ? 'Hide versions' : 'Versions'}
        </Button>
      </div>
      {listing && <LossAccountingVersions />}
      {base && (
        <EditorSheet open={changing} onOpenChange={setChanging} title="Change loss accounting" titleAside={<CardHelp cardTitle="Change loss accounting" content={lossChangeHelp()} />}>
          <LossAccountingForm base={base} onDone={() => setChanging(false)} />
        </EditorSheet>
      )}
    </>
  );
}

/**
 * No version in force: the proposed draft with its decision, then Change… from the newest version (the proposed one when
 * there is one), or from the seeded default when the plant has none (B3, owner 10 Dec 2026).
 */
function WithoutApprovedVersion() {
  const versions = useLossAccountingVersions();
  const items = versions.data?.items ?? [];
  const base = items.find((version) => version.state === 'proposed') ?? items[0];
  // the seed default only stands in when the versions are known to be none, never for a failed read (review round 4)
  return (
    <div className="space-y-3 text-sm">
      <NotApproved />
      <DataState state={dataStateOf(versions)} error={versions.error} onRetry={() => void versions.refetch()}>
        {versions.data && (
          <>
            <Proposed />
            <LossActions base={base?.policy ?? LOSS_ACCOUNTING_SEED_DEFAULT} />
          </>
        )}
      </DataState>
    </div>
  );
}

/**
 * Loss accounting rules, "Loss accounting": the version in force as facts, a proposed version open with its decision
 * for approvers ("Review and decide ↗": two people, a super administrator may decide alone), "Change…" for drafters and
 * "Versions" for the history. With no approved version yet (422 POLICY_NOT_APPROVED) the proposed draft, Versions and
 * Change… still show (B3). Every rule (roles, separation of duties, which version is in force) is the server's.
 */
export function LossAccountingCard() {
  const inForce = useLossAccountingInForce();
  const current = inForce.data;
  if (isPolicyNotApproved(inForce.error)) return <WithoutApprovedVersion />;
  return (
    <DataState state={dataStateOf(inForce)} error={inForce.error} onRetry={() => void inForce.refetch()}>
      {current?.policy && (
        <div className="space-y-3 text-sm">
          <InForce inForce={current} />
          <Proposed />
          <LossActions base={current.policy} />
        </div>
      )}
    </DataState>
  );
}
