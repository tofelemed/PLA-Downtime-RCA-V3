/**
 * P4 4.11a: the four investigations of the test weeks (DECISIONS 2026-11-15): farid creates and leads them, maryam
 * is the independent closure reviewer. Each names the stops it covers by schedule key. A and B carry the 5-Why, FMEA
 * and (A) the finished, verifiable action their gates need (P4 review #8). Teaching text only.
 */
import type { RcaStatus } from '../../../src/domain/rca/case-workflow';

/** A finished action: its evidence (CA4) and the verification window that has ended, so it can be verified (CA2). */
export interface FinishedAction {
  completedAt: string;
  evidence: string;
  verifyFrom: string;
  verifyTo: string;
}

export interface ScheduledAction {
  title: string;
  dueDate: string;
  actionType:
    | 'repair'
    | 'design_change'
    | 'procedure_change'
    | 'instrument_change';
  done?: FinishedAction;
}

/** One failure mode, one rated effect and one rated cause: a complete FMEA (CA5). */
export interface ScheduledFmea {
  failureMode: string;
  effect: string;
  severity: number;
  controls: string;
  cause: string;
  occurrence: number;
  detection: number;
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
  /** answered why levels with their evidence (CA6); null = no 5-Why */
  fiveWhy: ReadonlyArray<{ answer: string; evidence: string }> | null;
  fmea: ScheduledFmea | null;
  actions: readonly ScheduledAction[];
  /** written with the closure request (CA1); only a case going to Closed has one */
  residualRisk: string | null;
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
    fiveWhy: [
      {
        answer: 'R1 tripped on high temperature',
        evidence: 'DCS trip log 8 Nov 09:12',
      },
      {
        answer: 'The temperature loop overshot after the catalyst feed rose',
        evidence: 'TIC trend 8 Nov 08:50–09:12',
      },
      {
        answer: 'The loop was still tuned for the previous catalyst',
        evidence: 'Tuning record of 2025; catalyst changed in October',
      },
    ],
    fmea: {
      failureMode: 'R1 temperature loop overshoot',
      effect: 'High temperature trip; the extruder runs out of powder',
      severity: 7,
      controls: 'High temperature alarm and trip',
      cause: 'Loop tuning does not match the catalyst in use',
      occurrence: 4,
      detection: 5,
    },
    actions: [
      {
        title: 'Retune the R1 temperature loop for the current catalyst',
        dueDate: '2026-11-12',
        actionType: 'instrument_change',
        done: {
          completedAt: '2026-11-12T08:00:00Z',
          evidence: 'Loop tuning record TIC-R1 of 12 Nov',
          verifyFrom: '2026-11-13T02:30:00Z',
          verifyTo: '2026-11-27T02:30:00Z',
        },
      },
    ],
    residualRisk:
      'A new catalyst needs the loop retuned again; the catalyst change procedure now asks for it',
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
    fiveWhy: [
      {
        answer: 'The gear pump tripped on high vibration',
        evidence: 'Vibration trips on 1, 4, 7, 10 and 13 Nov',
      },
      {
        answer: 'The pump cavitated after each grade change',
        evidence: 'Suction pressure trend at each trip',
      },
      {
        answer: 'The suction pressure loop is tuned for one grade only',
        evidence: 'Controller settings unchanged across grades',
      },
    ],
    fmea: {
      failureMode: 'Melt gear pump cavitation',
      effect: 'High vibration trip of the extruder',
      severity: 6,
      controls: 'Vibration trip',
      cause: 'Suction pressure setpoint not adjusted for the grade',
      occurrence: 6,
      detection: 6,
    },
    actions: [
      {
        title: 'Retune the gear pump suction pressure loop per grade',
        dueDate: '2026-11-28',
        actionType: 'instrument_change',
      },
      {
        title: 'Add a suction pressure low alarm before the vibration trip',
        dueDate: '2026-12-05',
        actionType: 'design_change',
      },
    ],
    residualRisk: null,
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
    fiveWhy: null,
    fmea: null,
    actions: [],
    residualRisk: null,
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
    fiveWhy: null,
    fmea: null,
    actions: [],
    residualRisk: null,
    targetCloseDate: '2026-12-31',
  },
];
