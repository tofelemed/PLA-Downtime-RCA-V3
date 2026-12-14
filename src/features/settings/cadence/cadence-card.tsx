import { useMemo, useState } from 'react';
import { useLossAccountingInForce } from '@/api/v2/queries/loss-accounting';
import { useProfiles } from '@/api/v2/queries/profiles';
import { useUnitPeriodGrains } from '@/api/v2/queries/unit-cadence';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { UnitPeriodGrainView } from '@/api/v2/types/unit-cadence';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Button } from '@/features/ux-kit/controls/button';
import { Section } from '@/features/ux-kit/page-layout';
import { CardEditButton } from '../card-edit-button';
import { useUnitNames } from '../loss-accounting/use-unit-names';
import { cadenceHelp } from '../settings-help';
import { CadenceHistoryDialog } from './cadence-history-dialog';
import { modeLabel } from './cadence-model';
import { CadenceRequestDecision } from './cadence-request-decision';
import { CadenceRequestDialog, type CadenceUnit } from './cadence-request-form';

const TITLE = 'PLA cadence';
const CANNOT_REQUEST = 'Only the plant or integration administrator or production accounting can propose a cadence.';
/** a unit whose mode today the server does not give (no approved loss accounting or calendar for it) */
const NOT_SET = 'Not set';

/** Open requests of a unit, one entry per request (a request may hold several rows). */
function openRequests(rows: readonly UnitPeriodGrainView[]): UnitPeriodGrainView[][] {
  const byRequest = new Map<string, UnitPeriodGrainView[]>();
  for (const row of rows.filter((entry) => entry.state === 'proposed')) byRequest.set(row.requestId, [...(byRequest.get(row.requestId) ?? []), row]);
  return [...byRequest.values()];
}

/** One unit as a label/value row (owner 14 Dec 2026): its name, its mode today (the server's unit block, F10), its open requests. */
function CadenceUnitRow({ unit }: { unit: CadenceUnit }) {
  const grains = useUnitPeriodGrains(unit.id);
  const inForce = useLossAccountingInForce(unit.id);
  const block = inForce.data?.unit ?? null;
  const requests = openRequests(grains.data?.items ?? []);
  return (
    <li className="grid gap-x-6 gap-y-1 py-2 first:pt-0 last:pb-0 sm:grid-cols-[10rem_1fr]" data-testid="cadence-unit">
      <span className="text-muted-foreground">{unit.name}</span>
      <div className="min-w-0 space-y-2">
        <p data-testid="cadence-mode">{block ? modeLabel(block) : inForce.isLoading ? null : NOT_SET}</p>
        <DataState state={dataStateOf(grains)} error={grains.error} onRetry={() => void grains.refetch()}>
          {requests.map((request) => (
            <CadenceRequestDecision key={request[0].requestId} rows={request} />
          ))}
        </DataState>
      </div>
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
 * Loss accounting rules, "PLA cadence" (P4 4.10b, F10; owner 14 Dec 2026): one label/value row per unit with the mode
 * that applies today ("Declared · per shift"); "History" in the head opens every unit's dated stretches, and "Propose
 * change" the request dialog for loss accounting writers (closed with the reason for everyone else); approvers decide
 * open requests in the unit's row (never their own).
 */
export function CadenceCard({ className }: { className?: string }) {
  const { units, query } = useCadenceUnits();
  const { canEditLossAccounting } = useCapabilities();
  const [changing, setChanging] = useState(false);
  const [listing, setListing] = useState(false);
  const ready = units.length > 0;
  const actions = ready ? (
    <>
      <Button size="sm" variant="secondary" onClick={() => setListing(true)} data-testid="cadence-history">
        History
      </Button>
      <CardEditButton text="Propose change" label="Change PLA cadence" blockedReason={canEditLossAccounting ? null : CANNOT_REQUEST} onClick={() => setChanging(true)} testId="cadence-change" />
    </>
  ) : undefined;
  return (
    <Section framed id="pla-cadence" title={TITLE} headingLevel={3} className={className} help={cadenceHelp()} actionsBesideHelp actions={actions} attributes={{ 'data-testid': 'plant-pla-cadence' }}>
      <DataState state={dataStateOf(query, { isEmpty: !ready })} error={query.error} onRetry={() => void query.refetch()} detail="No unit has an approved profile yet.">
        <ul className="divide-y divide-border text-sm">
          {units.map((unit) => (
            <CadenceUnitRow key={unit.id} unit={unit} />
          ))}
        </ul>
      </DataState>
      {listing && <CadenceHistoryDialog units={units} onClose={() => setListing(false)} />}
      {changing && <CadenceRequestDialog units={units} onClose={() => setChanging(false)} />}
    </Section>
  );
}
