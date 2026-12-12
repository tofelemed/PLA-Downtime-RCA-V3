import { useState } from 'react';
import { useLossAccountingInForce, useLossAccountingVersions } from '@/api/v2/queries/loss-accounting';
import type { LossAccountingInForceView } from '@/api/v2/types/loss-accounting';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CardHelp } from '@/features/ux-kit/card-help';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { EditorSheet } from '@/features/ux-kit/editor-sheet';
import { isBuiltInDefaultStart } from '@/features/ux-kit/format/built-in-default';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { lossChangeHelp } from '../settings-help';
import { LossAccountingFacts } from './loss-accounting-facts';
import { LossAccountingForm } from './loss-accounting-form';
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

/** A version waiting for approval, open under the one in force with its decisions (the decision sits where it is made). */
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

/**
 * Plant settings, "Loss accounting": the version in force as facts, a proposed version open with Approve / Reject for
 * approvers, "Change…" for drafters and "Versions" for the history. Every rule (roles, separation of duties, which
 * version is in force) is the server's.
 */
export function LossAccountingCard() {
  const inForce = useLossAccountingInForce();
  const { canEditLossAccounting } = useCapabilities();
  const [changing, setChanging] = useState(false);
  const [listing, setListing] = useState(false);
  const current = inForce.data;
  return (
    <DataState state={dataStateOf(inForce)} error={inForce.error} onRetry={() => void inForce.refetch()}>
      {current?.policy && (
        <div className="space-y-3 text-sm">
          <InForce inForce={current} />
          <Proposed />
          <div className="flex flex-wrap items-center gap-2">
            {canEditLossAccounting && (
              <Button size="sm" onClick={() => setChanging(true)} data-testid="loss-change">
                Change…
              </Button>
            )}
            <Button size="sm" variant="outline" aria-expanded={listing} onClick={() => setListing((v) => !v)} data-testid="loss-versions-toggle">
              {listing ? 'Hide versions' : 'Versions'}
            </Button>
          </div>
          {listing && <LossAccountingVersions />}
          <EditorSheet open={changing} onOpenChange={setChanging} title="Change loss accounting" titleAside={<CardHelp cardTitle="Change loss accounting" content={lossChangeHelp()} />}>
            <LossAccountingForm base={current.policy} onDone={() => setChanging(false)} />
          </EditorSheet>
        </div>
      )}
    </DataState>
  );
}
