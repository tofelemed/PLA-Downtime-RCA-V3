import { monthCloseDefault } from '../../../src/domain/close/month-close-policy';
import {
  WORK_REMINDER_DEFAULT,
  WorkReminderPolicy,
} from '../../../src/domain/notifications/work-reminder-policy';
import { RECONCILIATION_SLA_DEFAULT } from '../../../src/domain/close/sla-policy';
import { RECONCILIATION_TOLERANCE_DEFAULT } from '../../../src/periods/engine-policy-bodies';
import { COVERAGE_GATE_DEFAULT } from '../../../src/periods/policy-bodies';
import {
  EditableOeeCore,
  EditableTolerance,
  editableTolerance,
} from '../../../src/v2/plant-policies/engine-policies-v2.dto';
import { editableMonthClose } from '../../../src/v2/plant-policies/workflow-policies-v2.dto';

/** HDPE-TRAIN plant rules (Persian month calendar, weekend Thu + Fri, Extruder1 HD5502 at 28 t/h). Bodies = the editable fields of each create DTO. */
export const HDPE_MONTH_CLOSE = {
  ...editableMonthClose(monthCloseDefault()),
  quantitiesCloseWorkingDay: 4,
}; // finance stays 5
export const HDPE_SLA = { ...RECONCILIATION_SLA_DEFAULT, submitWithinHours: 8 };
export const HDPE_COVERAGE_GATE = {
  ...COVERAGE_GATE_DEFAULT,
  requiredCoverageRatio: 0.98,
};
// 6.1b
export const HDPE_TOLERANCE: EditableTolerance = {
  ...editableTolerance(RECONCILIATION_TOLERANCE_DEFAULT),
  mode: 'percent',
  value: 0.5, // per cent points: 0.5 %
  submitGate: { mode: 'block', codedRatioTarget: 0.95 },
  dayGate: { mode: 'warn', codedRatioTarget: 0.99 },
};
export const HDPE_OEE_CORE: EditableOeeCore = {
  plannedStopsInsideScheduleReduceAvailability: true,
  derateComponent: 'availability',
  overlapAllocation: 'first_out',
};
// 6.6: HDPE-TRAIN tells production engineering of a long stop after 3 h, not the 2 h default
export const HDPE_REMINDERS: WorkReminderPolicy = {
  ...WORK_REMINDER_DEFAULT,
  longStopHours: 3,
};
