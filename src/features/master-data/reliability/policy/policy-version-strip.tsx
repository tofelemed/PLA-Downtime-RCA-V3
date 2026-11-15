import { useMicroStopPolicy } from '@/api/v2/queries/reliability-policies';
import type { MicroStopPolicyView } from '@/api/v2/types/reliability';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { isSeedNote } from '@/features/ux-kit/format/built-in-default';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { policyVersionLine } from './policy-version-line';

export interface PolicyVersionStripProps {
  unitId: string;
  format: ReliabilityFormat;
  /** manager approvers record versions; everyone else reads "· Manager approvers record new versions." */
  canWrite: boolean;
}

function Backdate({ view, format }: { view: MicroStopPolicyView; format: ReliabilityFormat }) {
  if (!view.requestedEffectiveFrom) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5" data-testid="policy-backdate">
      <span aria-hidden="true">·</span>
      <StatusBadge tone="neutral">Backdated</StatusBadge>
      <span>
        to {format.shortDateTime(view.requestedEffectiveFrom)}
        {view.backdateReason ? ` · ${view.backdateReason}` : ''}
      </span>
    </span>
  );
}

/**
 * The policy version in force, said once for the three cards (page 51 rulings 8–10): one row of the policy serves them
 * all. The version and its scope, the commissioning backdate and its reason (Ask 51.5), a person's note, and the readers'
 * line. One separator rule (UI review 51.5): every part after the first starts with "·" inside the same small gap. From
 * 640 px the note truncates with its full text on hover and focus; below, it wraps.
 */
export function PolicyVersionStrip({ unitId, format, canWrite }: PolicyVersionStripProps) {
  const policy = useMicroStopPolicy(unitId);
  const view = policy.data;
  const note = view?.notes && !isSeedNote(view.notes) ? view.notes : null;
  return (
    <div className="rounded-lg border bg-card px-4 py-2.5 text-sm" data-testid="policy-version-strip">
      <DataState state={dataStateOf(policy)} error={policy.error} onRetry={() => void policy.refetch()}>
        {view && (
          <p className="flex flex-wrap items-center gap-x-1 gap-y-1">
            <span data-testid="policy-version-line">{policyVersionLine(view, unitId, { number: format.number, dateTime: format.shortDateTime })}</span>
            <Backdate view={view} format={format} />
            {note && (
              <span className="text-muted-foreground sm:max-w-md sm:truncate" title={note} tabIndex={0} data-testid="policy-note">
                · {note}
              </span>
            )}
            {!canWrite && <span className="text-muted-foreground">· Manager approvers record new versions.</span>}
          </p>
        )}
      </DataState>
    </div>
  );
}
