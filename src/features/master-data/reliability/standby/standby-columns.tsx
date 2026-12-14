import type { StandbyEquipmentView, StandbyMetricsView } from '@/api/v2/types/reliability';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import type { OperationTimes } from '../work-orders/work-order-times';
import { MtbfCell, RetireButton } from './standby-cells';
import { EVALUATION_LABELS, fractionText, mtbfText, type MetricFormat } from './standby-metrics-model';
import type { StandbyAssets } from './use-standby-assets';

export interface RegistrationColumnContext {
  times: OperationTimes;
  assets: StandbyAssets;
  /** null = the reader may not retire (no write capability) */
  onRetire: ((row: StandbyEquipmentView) => void) | null;
}

const untilText = (row: StandbyEquipmentView, times: OperationTimes) => (row.effectiveTo ? times.at(row.effectiveTo) : 'In duty');

/** The asset's code and name in their own cells (owner 14 Dec 2026: one value per cell). */
function assetColumns<T extends { assetId: string }>(assets: StandbyAssets): DataTableColumn<T>[] {
  return [
    { id: 'asset', header: 'Asset', nowrap: true, cell: (r) => assets.codeOf(r.assetId) },
    { id: 'name', header: 'Name', cell: (r) => assets.nameOf(r.assetId) },
  ];
}

/** Below 640 px each registration stacks: the asset, Evaluated, "From 12 Oct 06:30 · In duty", Retire beside it. */
function stackedRegistration(context: RegistrationColumnContext): DataTableColumn<StandbyEquipmentView> {
  const { times, assets } = context;
  const cell = (r: StandbyEquipmentView) => (
    <StackedCell
      testId="registration-stacked"
      lines={[
        { parts: [assets.labelOf(r.assetId)] },
        { parts: [EVALUATION_LABELS[r.evaluation]], tone: 'muted' },
        { parts: [`From ${times.at(r.effectiveFrom)}`, r.effectiveTo ? `Until ${untilText(r, times)}` : 'In duty'], keepWhole: true },
      ]}
      action={<RetireButton row={r} assetLabel={assets.labelOf} onRetire={context.onRetire} />}
    />
  );
  return { id: 'asset', header: 'Registration', cell };
}

/** The registrations (page 47 ruling 20): Asset · Name · Evaluated · Standby from · Until (· Retire, small and grey). */
export function registrationColumns(context: RegistrationColumnContext, wide: boolean): DataTableColumn<StandbyEquipmentView>[] {
  const { times, assets } = context;
  if (!wide) return [stackedRegistration(context)];
  const columns: DataTableColumn<StandbyEquipmentView>[] = [
    ...assetColumns<StandbyEquipmentView>(assets),
    { id: 'evaluation', header: 'Evaluated', cell: (r) => EVALUATION_LABELS[r.evaluation] },
    { id: 'from', header: 'Standby from', cell: (r) => times.at(r.effectiveFrom), nowrap: true },
    { id: 'to', header: 'Until', cell: (r) => untilText(r, times), nowrap: true },
  ];
  if (!context.onRetire) return columns;
  return [...columns, { id: 'actions', header: '', headerLabel: 'Actions', align: 'right', cell: (r) => <RetireButton row={r} assetLabel={assets.labelOf} onRetire={context.onRetire} /> }];
}

export interface MeasureColumnContext {
  format: MetricFormat;
  assets: StandbyAssets;
}

/** Below 640 px: the asset · Evaluated; each fraction with its name; MTBF and running; time on standby. */
function stackedMeasure(m: StandbyMetricsView, { format, assets }: MeasureColumnContext) {
  const mtbf = m.operatingMtbf.value === null ? mtbfText(m, format) : <>MTBF <DurationText seconds={m.operatingMtbf.value} /></>;
  return (
    <StackedCell
      testId="measure-stacked"
      lines={[
        { parts: [<span key="asset">{assets.labelOf(m.assetId)}</span>, EVALUATION_LABELS[m.evaluation]] },
        { parts: [`Failure on demand ${fractionText(m.failureOnDemand, format)}`] },
        { parts: [`Test failures ${fractionText(m.testFailureFraction, format)}`] },
        { parts: [mtbf, <>running <DurationText seconds={m.runningSeconds} /></>], keepWhole: true },
        { parts: [<>On standby <DurationText seconds={m.standbySeconds} /></>], tone: 'muted' },
      ]}
    />
  );
}

/** The measures per standby asset (ruling 22): every figure the server's, only formatted; the row opens its log. */
export function measureColumns(context: MeasureColumnContext, wide: boolean): DataTableColumn<StandbyMetricsView>[] {
  const { format, assets } = context;
  if (!wide) return [{ id: 'asset', header: 'Standby asset', cell: (m) => stackedMeasure(m, context) }];
  return [
    ...assetColumns<StandbyMetricsView>(assets),
    { id: 'evaluation', header: 'Evaluated', cell: (m) => EVALUATION_LABELS[m.evaluation] },
    { id: 'demand', header: 'Failure on demand', cell: (m) => fractionText(m.failureOnDemand, format) },
    { id: 'tests', header: 'Test failures', cell: (m) => fractionText(m.testFailureFraction, format) },
    { id: 'mtbf', header: 'Operating MTBF', cell: (m) => <MtbfCell metrics={m} format={format} /> },
    { id: 'running', header: 'Running time', cell: (m) => <DurationText seconds={m.runningSeconds} />, nowrap: true },
    { id: 'standby', header: 'Time on standby', cell: (m) => <DurationText seconds={m.standbySeconds} />, nowrap: true },
  ];
}
