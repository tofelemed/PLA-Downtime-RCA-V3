import type { ReactNode } from 'react';
import type { PagedQueryResult } from '@/api/v2/queries/use-paged-query';
import { useUnitStateSignals } from '@/api/v2/queries/reliability-unit-state';
import type { UnitStateMappingView } from '@/api/v2/types/reliability';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { InForceBadge } from '@/features/ux-kit/in-force-badge';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { ANALOG_STOP_LABELS } from './analog-thresholds-model';
import { STATE_LABELS } from './mapping-editor-model';

type Mapping = UnitStateMappingView;
type Column = DataTableColumn<Mapping>;

interface Cells {
  signal: (m: Mapping) => ReactNode;
  rules: (m: Mapping) => ReactNode;
  staleness: (m: Mapping) => ReactNode;
  from: (m: Mapping) => string;
  until: (m: Mapping) => string;
}

/** "Analog: stopped below 5 · reduced below 40 · hysteresis 2 · rated 60 · an analog stop is Stopped (internal)" (Ask 51.6). */
function analogLine(m: Mapping): string | null {
  const t = m.thresholds;
  if (!t) return null;
  return `Analog: stopped below ${t.stopBelow} · reduced below ${t.reducedBelow} · hysteresis ${t.hysteresis} · rated ${t.ratedValue} · an analog stop is ${ANALOG_STOP_LABELS[t.stopState]}`;
}

function RulesCell({ m }: { m: Mapping }) {
  const analog = analogLine(m);
  return (
    <ul className="space-y-0.5">
      {m.rules.map((rule) => (
        <li key={`${rule.match}:${rule.state}`}>{`${rule.match} → ${STATE_LABELS[rule.state]}`}</li>
      ))}
      {analog && <li className="text-xs text-muted-foreground">{analog}</li>}
    </ul>
  );
}

/** "Stale after 32 s" and, muted, "every 10 s · jitter 2 s · 3 intervals · heartbeat"; "Exception-based (never stale)". */
function StalenessCell({ m, format }: { m: Mapping; format: ReliabilityFormat }) {
  if (m.staleAfterSeconds === null) return <>Exception-based (never stale)</>;
  const detail = [`every ${format.duration(m.expectedIntervalSeconds)}`, `jitter ${format.duration(m.jitterSeconds)}`, `${format.number(m.staleAfterIntervals)} intervals`, ...(m.isHeartbeat ? ['heartbeat'] : [])];
  return (
    <span className="block">
      <span className="block">Stale after {format.duration(m.staleAfterSeconds)}</span>
      <span className="block text-xs text-muted-foreground">{detail.join(' · ')}</span>
    </span>
  );
}

const notesOf = (m: Mapping) => m.notes || 'Not stated';

/** "Version 2" with the server's "In force" mark (X-4, UI review 51.7), never worked out from an open end on the screen. */
function VersionCell({ m, format }: { m: Mapping; format: ReliabilityFormat }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5" data-testid="mapping-version" data-version={m.version}>
      <span className="whitespace-nowrap">Version {format.number(m.version)}</span>
      {m.inForce && <InForceBadge />}
    </span>
  );
}

/** Version · Signal · Signal value → state · Staleness · From · Until · Notes (ruling 28); stacked below 640 px (ruling 32). */
function columnsOf(cells: Cells, format: ReliabilityFormat, wide: boolean): Column[] {
  if (!wide) {
    const cell = (m: Mapping) => (
      <StackedCell
        lines={[
          { parts: [`Version ${format.number(m.version)}`, `${cells.from(m)} – ${cells.until(m)}`], tone: 'strong', badge: m.inForce ? <InForceBadge /> : undefined },
          { parts: [cells.signal(m)] },
          { parts: [cells.rules(m)] },
          { parts: [cells.staleness(m)] },
          { parts: [notesOf(m)], tone: 'muted' },
        ]}
      />
    );
    return [{ id: 'version', header: 'Version', cell }];
  }
  return [
    { id: 'version', header: 'Version', cell: (m) => <VersionCell m={m} format={format} />, nowrap: true },
    { id: 'signal', header: 'Signal', cell: cells.signal },
    { id: 'rules', header: 'Signal value → state', cell: cells.rules },
    { id: 'stale', header: 'Staleness', cell: cells.staleness },
    { id: 'from', header: 'From', cell: cells.from, nowrap: true },
    { id: 'to', header: 'Until', cell: cells.until, nowrap: true },
    { id: 'notes', header: 'Notes', cell: notesOf },
  ];
}

/** Versions of a unit's state mapping, newest first, each with the signal it maps and its rules and staleness (Ask 51.6). */
export function MappingVersionsTable({ unitId, page, format }: { unitId: string; page: PagedQueryResult<Mapping>; format: ReliabilityFormat }) {
  const signals = useUnitStateSignals(unitId, true);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const signal = (m: Mapping): ReactNode => {
    const found = signals.items.find((s) => s.id === m.signalId);
    if (!found) return signals.isLoading ? 'Loading signals…' : "Signal not in the unit's list";
    return (
      <span className="block">
        <span className="block">{found.name}</span>
        <span className="block font-mono text-xs text-muted-foreground">{found.sourceKey}</span>
      </span>
    );
  };
  const cells: Cells = {
    signal,
    rules: (m) => <RulesCell m={m} />,
    staleness: (m) => <StalenessCell m={m} format={format} />,
    from: (m) => format.shortDateTime(m.effectiveFrom),
    until: (m) => (m.effectiveTo ? format.shortDateTime(m.effectiveTo) : 'Open-ended'),
  };
  return (
    <DataTable
      caption="State mapping versions"
      columns={columnsOf(cells, format, wide)}
      rows={page.rows}
      pager={page.pager}
      getRowKey={(m) => m.id}
      status={page.status}
      empty={{ title: 'No state mapping yet', text: 'No state mapping yet; without one the unit has no state timeline or availability bounds.' }}
    />
  );
}
