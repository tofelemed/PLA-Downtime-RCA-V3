import { useMemo, useState } from 'react';
import { useLossAccountingInForce } from '@/api/v2/queries/loss-accounting';
import { useProfiles } from '@/api/v2/queries/profiles';
import { useUnitPeriodGrains } from '@/api/v2/queries/unit-cadence';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { UnitPeriodGrainView } from '@/api/v2/types/unit-cadence';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { EditorSheet } from '@/features/ux-kit/editor-sheet';
import { useUnitNames } from '../loss-accounting/use-unit-names';
import { cadenceTimeline, modeLabel } from './cadence-model';
import { CadenceRequestDecision } from './cadence-request-decision';
import { CadenceRequestForm, type CadenceUnit } from './cadence-request-form';
import { CadenceTimeline } from './cadence-timeline';

/** Open requests of a unit, one entry per request (a request may hold several rows). */
function openRequests(rows: readonly UnitPeriodGrainView[]): UnitPeriodGrainView[][] {
  const byRequest = new Map<string, UnitPeriodGrainView[]>();
  for (const row of rows.filter((entry) => entry.state === 'proposed')) byRequest.set(row.requestId, [...(byRequest.get(row.requestId) ?? []), row]);
  return [...byRequest.values()];
}

/** One unit: its name, its mode today (the server's unit block, F10), its cadence and its open requests. */
function CadenceUnitRow({ unit }: { unit: CadenceUnit }) {
  const grains = useUnitPeriodGrains(unit.id);
  const inForce = useLossAccountingInForce(unit.id);
  const rows = grains.data?.items ?? [];
  const block = inForce.data?.unit ?? null;
  const segments = cadenceTimeline(rows, block?.cadenceRowId ?? null);
  return (
    <li className="space-y-2 py-3" data-testid="cadence-unit">
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-medium">{unit.name}</span>
        {block && <span className="text-sm text-muted-foreground" data-testid="cadence-mode">{modeLabel(block)}</span>}
      </p>
      <DataState state={dataStateOf(grains)} error={grains.error} onRetry={() => void grains.refetch()}>
        <CadenceTimeline segments={segments} />
        {openRequests(rows).map((request) => (
          <CadenceRequestDecision key={request[0].requestId} rows={request} />
        ))}
      </DataState>
    </li>
  );
}

/** Units with an approved profile, by name (the units a PLA cadence applies to). */
function useCadenceUnits(): { units: CadenceUnit[]; query: ReturnType<typeof useProfiles> } {
  const profiles = useProfiles({ state: 'approved' });
  const nameOf = useUnitNames();
  const pages = profiles.data?.pages;
  const units = useMemo(() => {
    const ids = [...new Set(flattenPages(pages).map((profile) => profile.unitId))];
    return ids.map((id) => ({ id, name: nameOf(id) ?? 'Unknown unit' })).sort((a, b) => a.name.localeCompare(b.name));
  }, [pages, nameOf]);
  return { units, query: profiles };
}

/**
 * Plant settings, "PLA cadence" (P4 4.10b, F10): per unit whether it is accounted per shift or per day and from when,
 * with the mode that applies today. Writers send "Change PLA cadence"; approvers decide open requests (never their own).
 */
export function CadenceCard() {
  const { units, query } = useCadenceUnits();
  const { canEditLossAccounting } = useCapabilities();
  const [changing, setChanging] = useState(false);
  return (
    <DataState state={dataStateOf(query, { isEmpty: units.length === 0 })} error={query.error} onRetry={() => void query.refetch()} detail="No unit has an approved profile yet.">
      <div className="space-y-2 text-sm">
        <ul className="divide-y divide-border">
          {units.map((unit) => (
            <CadenceUnitRow key={unit.id} unit={unit} />
          ))}
        </ul>
        {canEditLossAccounting && (
          <Button size="sm" onClick={() => setChanging(true)} data-testid="cadence-change">
            Change PLA cadence
          </Button>
        )}
        <EditorSheet open={changing} onOpenChange={setChanging} title="Change PLA cadence">
          <CadenceRequestForm units={units} onDone={() => setChanging(false)} />
        </EditorSheet>
      </div>
    </DataState>
  );
}
