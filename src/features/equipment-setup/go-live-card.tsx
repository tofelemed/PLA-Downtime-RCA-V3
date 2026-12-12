import { Button } from '@/features/ux-kit/controls/button';
import { useGoLive, useGoLiveCheck } from '@/api/v2/queries/go-live';
import type { GoLiveCheckV2View, ReadinessCheckView } from '@/api/v2/types/equipment-readiness';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useUnitLiveText } from '@/features/master-data/units/unit-live';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import { goLiveHelp } from './go-live-help';

const REASON_ID = 'go-live-reason';

const labelsOf = (checks: readonly ReadinessCheckView[]) => checks.map((check) => check.label).join(', ');

/** "Not ready to go live: PLA cadence, Plant rules signed off", or that every check passes. */
function verdictText(check: GoLiveCheckV2View): string {
  if (check.failing.length > 0) return `Not ready to go live: ${labelsOf(check.failing)}`;
  return 'Every gate check passes.';
}

/** The live line; a unit live before the gate also lists the checks that fail today. */
function LiveState({ check }: { check: GoLiveCheckV2View }) {
  const liveText = useUnitLiveText();
  const live = check.live;
  if (!live) return null;
  return (
    <div className="space-y-1 text-sm">
      <p data-testid="go-live-state">{liveText({ liveFrom: live.from, liveBasis: live.basis })}</p>
      {live.basis === 'migration' && check.failing.length > 0 && <p className="text-muted-foreground">Failing today: {labelsOf(check.failing)}</p>}
    </div>
  );
}

/** "Mark unit live" (the panel's one primary action), disabled with its reason while a gate check fails. */
function MarkLive({ check }: { check: GoLiveCheckV2View }) {
  const goLive = useGoLive();
  const reason = check.passed ? null : verdictText(check);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={!check.passed || goLive.isPending} aria-describedby={reason ? REASON_ID : undefined} onClick={() => void goLive.submit(check.unitId).catch(() => undefined)}>
          {goLive.isPending ? 'Marking live…' : 'Mark unit live'}
        </Button>
        <DisabledReason id={REASON_ID} reason={reason} />
      </div>
      {goLive.isError && <FriendlyErrorAlert error={goLive.error} />}
    </div>
  );
}

function GoLiveBody({ check }: { check: GoLiveCheckV2View }) {
  const { canMarkUnitLive } = useCapabilities();
  if (check.live) return <LiveState check={check} />;
  return (
    <div className="space-y-3">
      <p className="text-sm" data-testid="go-live-verdict">{verdictText(check)}</p>
      {canMarkUnitLive && <MarkLive check={check} />}
    </div>
  );
}

function GoLiveGate({ unitId }: { unitId: string }) {
  const gate = useGoLiveCheck(unitId);
  return (
    <Section framed title="Go live" help={goLiveHelp()} attributes={{ 'data-testid': 'go-live-card' }}>
      {gate.isError && <FriendlyErrorAlert error={gate.error} onRetry={() => void gate.refetch()} />}
      {gate.isPending && !gate.isError && <p role="status" className="text-sm text-muted-foreground">Running the go-live checks…</p>}
      {gate.data && <GoLiveBody check={gate.data} />}
    </Section>
  );
}

/**
 * The go-live gate of the guide's unit (7.8, R9), after the "Validate inputs" phase: the failing gate checks and
 * "Mark unit live" for plant administrators and manager approvers, or the unit's live state. Nothing without a unit.
 * The server decides.
 */
export function GoLiveCard({ unitId }: { unitId: string }) {
  return unitId ? <GoLiveGate unitId={unitId} /> : null;
}
