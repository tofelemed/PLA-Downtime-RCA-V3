import type { UncertaintyContributionView } from '@/api/v2/types/uncertainty';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { StackedCell } from '@/features/ux-kit/data-table/stacked-cell';
import { unitHeading } from '@/features/ux-kit/data-table/unit-heading';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat, type NumberFormat } from '@/features/ux-kit/use-number-format';
import { COMPONENT_KIND_LABELS } from '../model/budget-form';

/** One component's stored inputs (Ask 1): its standard uncertainty u and sensitivity c, as sent. */
export interface ComponentInput {
  standardUncertainty: string | null;
  sensitivity: string | null;
}

export interface ComponentsTableProps {
  contributions: readonly UncertaintyContributionView[];
  /** by component index; the preview passes the draft's rows */
  inputs: readonly ComponentInput[];
  uom: string;
  /** stored correlations, one line each under the table (Ask 1) */
  correlations?: ReadonlyArray<{ a: number; b: number; coefficient: string }>;
}

interface Cells {
  u: (c: UncertaintyContributionView) => string;
  sensitivity: (c: UncertaintyContributionView) => string;
  contribution: (c: UncertaintyContributionView) => string;
  share: (c: UncertaintyContributionView) => string;
  kind: (c: UncertaintyContributionView) => string;
}

/** A negative figure with a true minus (U+2212, X8). */
const minus = (text: string) => text.replace(/^-/, '−');

function cellsOf(format: NumberFormat, inputs: readonly ComponentInput[]): Cells {
  const input = (c: UncertaintyContributionView) => inputs[c.index];
  return {
    u: (c) => format.decimal(input(c)?.standardUncertainty ?? null, 3),
    sensitivity: (c) => minus(format.text(input(c)?.sensitivity ?? '1')),
    contribution: (c) => format.decimal(c.contribution, 3),
    share: (c) => (c.shareOfVariance === null ? 'Not available' : format.percent(Number(c.shareOfVariance) * 100, 1)),
    kind: (c) => COMPONENT_KIND_LABELS[c.kind] ?? c.kind,
  };
}

function wideColumns(cells: Cells, uom: string): DataTableColumn<UncertaintyContributionView>[] {
  return [
    { id: 'component', header: 'Component', cell: (c) => <span className="break-words">{c.label}</span> },
    { id: 'kind', header: 'Kind', cell: cells.kind },
    { id: 'u', ...unitHeading('Standard uncertainty', uom, 'u'), align: 'right', wrapHeader: true, cell: cells.u },
    { id: 'c', ...unitHeading('Sensitivity', null, 'c'), align: 'right', cell: cells.sensitivity },
    { id: 'contribution', ...unitHeading('Contribution', uom, '|c·u|'), align: 'right', wrapHeader: true, cell: cells.contribution },
    { id: 'share', header: 'Share of variance', align: 'right', cell: cells.share },
  ];
}

/** Below 640 px one column of stacked rows with every fact (page 38 ruling 20). */
function narrowColumns(cells: Cells, uom: string): DataTableColumn<UncertaintyContributionView>[] {
  return [{
    id: 'component',
    header: 'Component',
    cell: (c) => (
      <StackedCell testId="component-stacked" lines={[
        { parts: [c.label, cells.kind(c)], tone: 'strong' },
        { parts: [`u ${cells.u(c)} ${uom}`, `c ${cells.sensitivity(c)}`, `|c·u| ${cells.contribution(c)} ${uom}`], keepWhole: true },
        { parts: [c.shareOfVariance === null ? 'Share of variance not available' : `${cells.share(c)} of the variance`], tone: 'muted' },
      ]} />
    ),
  }];
}

/** "Correlated: FT-101 and Packing scale, r = 0.50" per stored correlation. */
function CorrelationLines({ correlations, contributions }: Required<Pick<ComponentsTableProps, 'correlations'>> & Pick<ComponentsTableProps, 'contributions'>) {
  const format = useNumberFormat();
  const name = (index: number) => contributions.find((c) => c.index === index)?.label ?? `Component ${index + 1}`;
  if (correlations.length === 0) return null;
  return (
    <ul className="space-y-0.5 text-sm text-muted-foreground" data-testid="budget-correlation-lines">
      {correlations.map((r) => (
        <li key={`${r.a}-${r.b}`}>Correlated: {name(r.a)} and {name(r.b)}, r = {minus(format.decimal(r.coefficient, 2))}</li>
      ))}
    </ul>
  );
}

/** The components table (page 38 ruling 8): the shared table look, units and symbols in their own case (38.1), each input (Ask 1). */
export function ComponentsTable({ contributions, inputs, uom, correlations = [] }: ComponentsTableProps) {
  const format = useNumberFormat();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const cells = cellsOf(format, inputs);
  return (
    <div className="min-w-0 space-y-2">
      <DataTable caption="Components" columns={wide ? wideColumns(cells, uom) : narrowColumns(cells, uom)} rows={contributions} getRowKey={(c) => String(c.index)} pager="none" density="compact" />
      <CorrelationLines correlations={correlations} contributions={contributions} />
    </div>
  );
}
