import type { SignalView } from '@/api/v2/types/integration-mappings';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf, SIGNAL_TYPE_LABELS } from '@/features/ux-kit/labels';
import { signalUomText } from '../model/signal-uom';
import { PreviewButton, SignalNameLink } from './signal-cells';

export interface SignalColumnContext {
  wide: boolean;
  allowBackfill: boolean;
  unitName: (id: string) => string;
  selectedId: string | null;
  onSelect: (signal: SignalView) => void;
}

const versionOf = (signal: SignalView) => `Version ${signal.version}${signal.effectiveTo === null ? ' · current' : ''}`;

function wideColumns(context: SignalColumnContext): DataTableColumn<SignalView>[] {
  const actionHeading = context.allowBackfill ? 'Quantity and backfill' : 'Stored samples and quantity';
  return [
    { id: 'name', header: 'Signal', cell: (signal) => <SignalNameLink signal={signal} /> },
    { id: 'type', header: 'Type', nowrap: true, cell: (signal) => labelOf(SIGNAL_TYPE_LABELS, signal.semanticType) },
    { id: 'uom', header: 'Unit of measure', nowrap: true, cell: signalUomText },
    { id: 'unit', header: 'Production unit', cell: (signal) => <span>{context.unitName(signal.unitId)}</span> },
    { id: 'version', header: 'Version', nowrap: true, cell: versionOf },
    { id: 'actions', header: <span className="sr-only">{actionHeading}</span>, headerLabel: actionHeading, cell: (signal) => <PreviewButton signal={signal} context={context} /> },
  ];
}

/** One stacked phone row: name · kind, unit of measure and production unit · version · Preview (page 56 ruling 12). */
function stackedColumn(context: SignalColumnContext): DataTableColumn<SignalView> {
  const cell = (signal: SignalView) => (
    <StackedCell
      lines={[
        { parts: [<SignalNameLink key="name" signal={signal} />], tone: 'strong' },
        { parts: [labelOf(SIGNAL_TYPE_LABELS, signal.semanticType), signalUomText(signal), context.unitName(signal.unitId)], tone: 'muted' },
        { parts: [versionOf(signal)], tone: 'muted' },
      ]}
      action={<PreviewButton signal={signal} context={context} />}
    />
  );
  return { id: 'name', header: 'Signal', cell };
}

/** The signal list's columns (page 56 ruling 24): six from 640 px with a screen-reader heading on the action; one stacked column below. */
export function signalColumns(context: SignalColumnContext): DataTableColumn<SignalView>[] {
  return context.wide ? wideColumns(context) : [stackedColumn(context)];
}
