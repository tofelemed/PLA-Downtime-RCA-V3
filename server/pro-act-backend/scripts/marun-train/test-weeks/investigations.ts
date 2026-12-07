/**
 * P4 4.11a: the four investigations of the test weeks (DECISIONS 2026-11-15): farid creates and leads them, maryam
 * is the independent closure reviewer. Each names the stops it covers by schedule key. Teaching text only.
 */
import type { RcaStatus } from '../../../src/domain/rca/case-workflow';

export interface ScheduledAction {
  title: string;
  dueDate: string;
}

export interface ScheduledInvestigation {
  key: 'A' | 'B' | 'C' | 'D';
  title: string;
  description: string;
  unitCode: string;
  equipmentCode: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  /** schedule keys of the stops the case links */
  stopKeys: readonly string[];
  /** the status the case should reach; moves past Analysis need the case's gates (CA1–CA7) */
  target: RcaStatus;
  rootCause: { causeCode: string; statement: string } | null;
  actions: readonly ScheduledAction[];
  targetCloseDate: string;
}

export const INVESTIGATIONS: readonly ScheduledInvestigation[] = [
  {
    key: 'A',
    title: 'Reactor R1 temperature excursion on 8 Nov',
    description:
      'R1 tripped on high temperature; the extruder ran out of powder for 64 minutes.',
    unitCode: 'POLY1',
    equipmentCode: 'POLY1-R1',
    priority: 'High',
    stopKeys: ['R1-1', 'R1-1-FEED'],
    target: 'Closed',
    rootCause: {
      causeCode: 'ME-CONTROL-TUNING',
      statement: 'Reactor temperature loop tuned for the previous catalyst',
    },
    actions: [
      {
        title: 'Retune the R1 temperature loop for the current catalyst',
        dueDate: '2026-11-12',
      },
    ],
    targetCloseDate: '2026-11-30',
  },
  {
    key: 'B',
    title: 'Repeated melt gear pump trips',
    description:
      'Five high-vibration trips of the melt gear pump in two weeks.',
    unitCode: 'Extruder1',
    equipmentCode: 'EXT1-GP',
    priority: 'High',
    stopKeys: ['GP-1', 'GP-2', 'GP-3', 'GP-4', 'GP-5'],
    target: 'Monitoring',
    rootCause: {
      causeCode: 'ME-CONTROL-TUNING',
      statement:
        'Suction pressure control tuned for one grade only; it cavitates the pump on grade changes',
    },
    actions: [
      {
        title: 'Retune the gear pump suction pressure loop per grade',
        dueDate: '2026-11-28',
      },
      {
        title: 'Add a suction pressure low alarm before the vibration trip',
        dueDate: '2026-12-05',
      },
    ],
    targetCloseDate: '2026-12-15',
  },
  {
    key: 'C',
    title: 'Pelletizer knife wear',
    description:
      'Four pelletizer stops for worn knives; tails and chains in the product.',
    unitCode: 'Extruder1',
    equipmentCode: 'Pelletizer1',
    priority: 'Medium',
    stopKeys: ['KN-1', 'KN-2', 'KN-3', 'KN-4'],
    target: 'Analysis',
    rootCause: {
      causeCode: 'EQ-CUTTER-WEAR',
      statement: 'Knives used beyond the change interval',
    },
    actions: [],
    targetCloseDate: '2026-12-20',
  },
  {
    key: 'D',
    title: 'Bagging line jams',
    description: 'Recurring jams of the bagging machine.',
    unitCode: 'BAG1',
    equipmentCode: 'BAG1-BAG',
    priority: 'Low',
    stopKeys: ['BAG-1', 'BAG-2', 'BAG-4', 'BAG-5'],
    target: 'Draft',
    rootCause: null,
    actions: [],
    targetCloseDate: '2026-12-31',
  },
];
