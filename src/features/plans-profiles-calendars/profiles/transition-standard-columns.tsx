import type { TransitionStandardView } from '@/api/v2/types/profiles';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { Quantity } from '@/features/ux-kit/quantity';
import { VersionCell } from '../components/version-cell';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { operatingModeLabel } from '../model/plan-labels';
import { VersionActions } from './version-actions';

type Column = DataTableColumn<TransitionStandardView>;

export interface TransitionColumnsInput {
  refs: PlanningRefs;
  /** profile approvers only: otherwise the Actions column would stay empty (page 53 ruling 9) */
  withActions: boolean;
  /** 640 px and wider: the eight columns; narrower: one stacked column (ruling 25) */
  wide: boolean;
}

/** "Any catalyst · Normal", "Ziegler-Natta · Any mode" (page 53 ruling 7: where the entry applies, in one column). */
const appliesTo = (s: TransitionStandardView) => `${s.catalystFamily ?? 'Any catalyst'} · ${s.operatingMode ? operatingModeLabel(s.operatingMode) : 'Any mode'}`;

const gradeChangeOf = (standard: TransitionStandardView, refs: PlanningRefs) => (
  <span className="font-medium" data-testid="transition-standard-row">
    {refs.productName(standard.fromProductId)} → {refs.productName(standard.toProductId)}
  </span>
);

const offgradeOf = (s: TransitionStandardView) => (s.referenceOffgradeQty ? <Quantity value={s.referenceOffgradeQty} uom={s.offgradeUom ?? ''} /> : 'Time share');
const evidenceOf = (s: TransitionStandardView) => (
  <>
    {s.sampleCount ? <LocalizedNumber text={`${s.sampleCount} transitions · `} /> : ''}
    {s.evidence ?? 'Not stated'}
  </>
);
const effectiveOf = (s: TransitionStandardView, refs: PlanningRefs) => <PlantTimeRange short className="whitespace-nowrap" from={s.effectiveFrom} to={s.effectiveTo} tz={refs.timezone} />;
const actionsOf = (s: TransitionStandardView, refs: PlanningRefs) => (
  <VersionActions resource="transition-standards" id={s.id} state={s.state} timezone={refs.timezone} authorId={s.createdBy} confirmApprove version={s.version} />
);

function wideColumns({ refs, withActions }: TransitionColumnsInput): Column[] {
  const columns: Column[] = [
    { id: 'change', header: 'Grade change', cell: (s) => gradeChangeOf(s, refs) },
    { id: 'applies', header: 'Applies to', cell: appliesTo },
    { id: 'version', header: 'Version', cell: (s) => <VersionCell version={s} timezone={refs.timezone} /> },
    { id: 'reference', header: 'Reference', align: 'right', nowrap: true, cell: (s) => <DurationText seconds={s.referenceSeconds} /> },
    { id: 'offgrade', header: 'Reference off-grade', align: 'right', nowrap: true, cell: offgradeOf },
    { id: 'evidence', header: 'Evidence', cell: (s) => <span className="text-xs">{evidenceOf(s)}</span> },
    { id: 'effective', header: 'Effective', nowrap: true, cell: (s) => effectiveOf(s, refs) },
  ];
  return withActions ? [...columns, { id: 'actions', header: 'Actions', nowrap: true, cell: (s) => actionsOf(s, refs) }] : columns;
}

/** Ruling 25: grade change; applies to; version and badges; reference · off-grade; evidence; effective; actions. */
function stackedColumn({ refs, withActions }: TransitionColumnsInput): Column {
  return {
    id: 'change',
    header: 'Grade change',
    cell: (s) => (
      <StackedCell
        testId="transition-standard-stacked"
        lines={[
          { parts: [gradeChangeOf(s, refs)], tone: 'strong' },
          { parts: [appliesTo(s)], tone: 'muted' },
          { parts: [<VersionCell key="version" version={s} timezone={refs.timezone} />] },
          { parts: [<DurationText key="ref" seconds={s.referenceSeconds} />, offgradeOf(s)], keepWhole: true },
          { parts: [evidenceOf(s)], tone: 'muted' },
          { parts: [effectiveOf(s, refs)], keepWhole: true },
        ]}
        action={withActions ? actionsOf(s, refs) : undefined}
      />
    ),
  };
}

/** The transition standards table's columns (page 53 rulings 7, 9, 25). */
export function transitionStandardColumns(input: TransitionColumnsInput): Column[] {
  return input.wide ? wideColumns(input) : [stackedColumn(input)];
}
