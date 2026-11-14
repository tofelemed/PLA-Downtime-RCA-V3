import type { StandbyEquipmentView, StandbyMetricsView } from '@/api/v2/types/reliability';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import type { OperationTimes } from '../work-orders/work-order-times';
import { DrillButton, MtbfCell, RetireButton } from './standby-cells';
import { EVALUATION_LABELS, fractionText, mtbfText, type MetricFormat } from './standby-metrics-model';

export interface RegistrationColumnContext {
  times: OperationTimes;
  assetLabel: (id: string) => string;
  /** null = the reader may not retire (no write capability) */
  onRetire: ((row: StandbyEquipmentView) => void) | null;
}

const untilText = (row: StandbyEquipmentView, times: OperationTimes) => (row.effectiveTo ? times.at(row.effectiveTo) : 'In duty');

/**
 * The registrations (page 47 ruling 20): from 640 px Asset · Evaluated · Standby from · Until (· Retire); below it each
 * registration stacks: the asset, Evaluated, "From 12 Oct 06:30 · In duty", Retire on its own line.
 */
export function registrationColumns(context: RegistrationColumnContext, wide: boolean): DataTableColumn<StandbyEquipmentView>[] {
  const { times, assetLabel } = context;
  if (!wide) {
    const cell = (r: StandbyEquipmentView) => (
      <StackedCell
        testId="registration-stacked"
        lines={[
          { parts: [assetLabel(r.assetId)], tone: 'strong' },
          { parts: [EVALUATION_LABELS[r.evaluation]], tone: 'muted' },
          { parts: [`From ${times.at(r.effectiveFrom)}`, r.effectiveTo ? `Until ${untilText(r, times)}` : 'In duty'], keepWhole: true },
        ]}
        action={<RetireButton row={r} assetLabel={assetLabel} onRetire={context.onRetire} />}
      />
    );
    return [{ id: 'asset', header: 'Registration', cell }];
  }
  const columns: DataTableColumn<StandbyEquipmentView>[] = [
    { id: 'asset', header: 'Asset', cell: (r) => assetLabel(r.assetId) },
    { id: 'evaluation', header: 'Evaluated', cell: (r) => EVALUATION_LABELS[r.evaluation] },
    { id: 'from', header: 'Standby from', cell: (r) => times.at(r.effectiveFrom), nowrap: true },
    { id: 'to', header: 'Until', cell: (r) => untilText(r, times), nowrap: true },
  ];
  if (!context.onRetire) return columns;
  return [...columns, { id: 'actions', header: '', headerLabel: 'Actions', align: 'right', cell: (r) => <RetireButton row={r} assetLabel={assetLabel} onRetire={context.onRetire} /> }];
}

export interface MeasureColumnContext {
  format: MetricFormat;
  assetLabel: (id: string) => string;
  /** the asset's code for the drill's name ("Show the log of P-101B") */
  assetCode: (id: string) => string;
  /** Ask 47.3: show the asset's log entries below */
  onDrill: (assetId: string) => void;
}

/** Below 640 px (ruling 22): the asset · Evaluated; each fraction with its name; MTBF and running; standby; "Log ↓". */
function stackedMeasure(m: StandbyMetricsView, context: MeasureColumnContext) {
  const { format } = context;
  const mtbf = m.operatingMtbf.value === null ? mtbfText(m, format) : <>MTBF <DurationText seconds={m.operatingMtbf.value} /></>;
  return (
    <StackedCell
      testId="measure-stacked"
      lines={[
        { parts: [<span key="asset" className="font-medium">{context.assetLabel(m.assetId)}</span>, EVALUATION_LABELS[m.evaluation]] },
        { parts: [`Failure on demand ${fractionText(m.failureOnDemand, format)}`] },
        { parts: [`Test failures ${fractionText(m.testFailureFraction, format)}`] },
        { parts: [mtbf, <>running <DurationText seconds={m.runningSeconds} /></>], keepWhole: true },
        { parts: [<>On standby <DurationText seconds={m.standbySeconds} /></>], tone: 'muted' },
      ]}
      action={<DrillButton assetId={m.assetId} code={context.assetCode(m.assetId)} onDrill={context.onDrill} />}
    />
  );
}

/** The measures per standby asset (ruling 22): every figure the server's, only formatted; "Log ↓" ends each row. */
export function measureColumns(context: MeasureColumnContext, wide: boolean): DataTableColumn<StandbyMetricsView>[] {
  const { format, assetLabel } = context;
  if (!wide) return [{ id: 'asset', header: 'Standby asset', cell: (m) => stackedMeasure(m, context) }];
  return [
    { id: 'asset', header: 'Asset', cell: (m) => assetLabel(m.assetId) },
    { id: 'evaluation', header: 'Evaluated', cell: (m) => EVALUATION_LABELS[m.evaluation] },
    { id: 'demand', header: 'Failure on demand', cell: (m) => fractionText(m.failureOnDemand, format) },
    { id: 'tests', header: 'Test failures', cell: (m) => fractionText(m.testFailureFraction, format) },
    { id: 'mtbf', header: 'Operating MTBF', cell: (m) => <MtbfCell metrics={m} format={format} /> },
    { id: 'running', header: 'Running time', cell: (m) => <DurationText seconds={m.runningSeconds} />, nowrap: true },
    { id: 'standby', header: 'Time on standby', cell: (m) => <DurationText seconds={m.standbySeconds} />, nowrap: true },
    { id: 'log', header: '', headerLabel: 'Log', align: 'right', cell: (m) => <DrillButton assetId={m.assetId} code={context.assetCode(m.assetId)} onDrill={context.onDrill} /> },
  ];
}
