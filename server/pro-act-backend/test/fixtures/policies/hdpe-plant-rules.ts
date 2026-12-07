import { monthCloseDefault } from '../../../src/domain/close/month-close-policy';
import { RECONCILIATION_SLA_DEFAULT } from '../../../src/domain/close/sla-policy';
import { COVERAGE_GATE_DEFAULT } from '../../../src/periods/policy-bodies';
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
