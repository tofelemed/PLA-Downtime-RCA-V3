import type { TransitionStandardView } from '@/api/v2/types/profiles';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { Quantity } from '@/features/ux-kit/quantity';
import { VersionCell, VersionNumberCell, VersionStateCell } from '../components/version-cell';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { operatingModeLabel } from '../model/plan-labels';
import { VersionActions } from './version-actions';

type Column = DataTableColumn<TransitionStandardView>;

export interface TransitionColumnsInput {
  refs: PlanningRefs;
  /** profile approvers only: otherwise the Actions column would stay empty (page 53 ruling 9) */
  withActions: boolean;
  /** 640 px and wider: the columns; narrower: one stacked column (ruling 25) */
  wide: boolean;
}

const catalystOf = (s: TransitionStandardView) => s.catalystFamily ?? 'Any catalyst';
const modeOf = (s: TransitionStandardView) => (s.operatingMode ? operatingModeLabel(s.operatingMode) : 'Any mode');

const gradeChangeOf = (standard: TransitionStandardView, refs: PlanningRefs) => (
  <span data-testid="transition-standard-row">
    {refs.productName(standard.fromProductId)} → {refs.productName(standard.toProductId)}
  </span>
);

const offgradeOf = (s: TransitionStandardView) => (s.referenceOffgradeQty ? <Quantity value={s.referenceOffgradeQty} uom={s.offgradeUom ?? ''} /> : 'Time share');
/** The evidence in words; how many transitions it rests on in its hover (one value per cell). */
const evidenceOf = (s: TransitionStandardView) => <span title={s.sampleCount ? `${s.sampleCount} transitions` : undefined}>{s.evidence ?? 'Not stated'}</span>;
const effectiveOf = (s: TransitionStandardView, refs: PlanningRefs) => <PlantTimeRange short className="whitespace-nowrap" from={s.effectiveFrom} to={s.effectiveTo} tz={refs.timezone} />;
const actionsOf = (s: TransitionStandardView, refs: PlanningRefs) => (
  <VersionActions resource="transition-standards" id={s.id} state={s.state} timezone={refs.timezone} authorId={s.createdBy} confirmApprove version={s.version} />
);

/** Owner 14 Dec 2026, one value per cell: grade change, catalyst, mode, version, state, reference, off-grade, evidence, effective. */
function wideColumns({ refs, withActions }: TransitionColumnsInput): Column[] {
  const columns: Column[] = [
    { id: 'change', header: 'Grade change', cell: (s) => gradeChangeOf(s, refs) },
    { id: 'catalyst', header: 'Catalyst', cell: catalystOf },
    { id: 'mode', header: 'Operating mode', cell: modeOf },
    { id: 'version', header: 'Version', cell: (s) => <VersionNumberCell version={s} timezone={refs.timezone} /> },
    { id: 'state', header: 'State', cell: (s) => <VersionStateCell version={s} /> },
    { id: 'reference', header: 'Reference', align: 'right', nowrap: true, cell: (s) => <DurationText seconds={s.referenceSeconds} /> },
    { id: 'offgrade', header: 'Reference off-grade', align: 'right', nowrap: true, cell: offgradeOf },
    { id: 'evidence', header: 'Evidence', cell: evidenceOf },
    { id: 'effective', header: 'Effective', nowrap: true, cell: (s) => effectiveOf(s, refs) },
  ];
  return withActions ? [...columns, { id: 'actions', header: 'Actions', nowrap: true, cell: (s) => actionsOf(s, refs) }] : columns;
}

/** Ruling 25: grade change; catalyst · mode; version and badges; reference · off-grade; evidence; effective; actions. */
function stackedColumn({ refs, withActions }: TransitionColumnsInput): Column {
  return {
    id: 'change',
    header: 'Grade change',
    cell: (s) => (
      <StackedCell
        testId="transition-standard-stacked"
        lines={[
          { parts: [gradeChangeOf(s, refs)], tone: 'strong' },
          { parts: [catalystOf(s), modeOf(s)], tone: 'muted' },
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
