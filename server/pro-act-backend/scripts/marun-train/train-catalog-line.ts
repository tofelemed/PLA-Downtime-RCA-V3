/**
 * P4 4.11a: the full HDPE line of the training plant, as DECISIONS "2026-11-15 — Marun only" built it by hand: the
 * reactor, dryer and bagging units around Extruder1, their equipment, the feed routes POLY1 → DRY1 → Extruder1 → BAG1,
 * the reason codes of the stop story and the two RCA causes its investigations need. Teaching values only, not Marun
 * operating data. Fields follow the P6 DTOs (no unit capacity or unit of measure, no route yield factor).
 */
import type { CauseSpec, ReasonSpec } from './train-catalog-codes';

export interface LineUnitSpec {
  code: string;
  name: string;
  description: string;
  /** owner 2026-12-08: only Extruder1 counts in the plant total (it owns the production account) */
  countsInPlantTotal: boolean;
}

export interface LineAssetSpec {
  code: string;
  name: string;
  unitCode: string;
  assetType: string;
  criticality: string;
  description: string;
}

export const LINE_UNITS: readonly LineUnitSpec[] = [
  {
    code: 'POLY1',
    name: 'Polymerization reactor train',
    description: 'Slurry reactors R1 and R2 making HDPE powder',
    countsInPlantTotal: false,
  },
  {
    code: 'DRY1',
    name: 'Powder dryer',
    description: 'Centrifuge and fluid-bed dryer feeding the extruder',
    countsInPlantTotal: false,
  },
  {
    code: 'BAG1',
    name: 'Bagging',
    description: 'Pellet silo and bagging line after the extruder',
    countsInPlantTotal: false,
  },
];

const equipment = (
  code: string,
  name: string,
  unitCode: string,
  criticality = 'High',
): LineAssetSpec => ({
  code,
  name,
  unitCode,
  assetType: 'Equipment',
  criticality,
  description: `${name} (${unitCode})`,
});

export const LINE_ASSETS: readonly LineAssetSpec[] = [
  equipment('POLY1-R1', 'Reactor R1', 'POLY1'),
  equipment('POLY1-R2', 'Reactor R2', 'POLY1'),
  equipment('POLY1-CMP', 'Recycle gas compressor', 'POLY1'),
  equipment('DRY1-CF', 'Centrifuge', 'DRY1'),
  equipment('DRY1-DRYER', 'Fluid-bed dryer', 'DRY1'),
  equipment('BAG1-SILO', 'Pellet silo', 'BAG1', 'Medium'),
  equipment('BAG1-BAG', 'Bagging machine', 'BAG1', 'Medium'),
  equipment('EXT1-GP', 'Melt gear pump', 'Extruder1'),
  equipment('EXT1-SC', 'Screen changer', 'Extruder1'),
  equipment('Pelletizer1', 'Underwater pelletizer', 'Extruder1'),
];

/** Feed routes in flow order, bahram authors, reza approves. */
export const LINE_ROUTES: ReadonlyArray<{ from: string; to: string }> = [
  { from: 'POLY1', to: 'DRY1' },
  { from: 'DRY1', to: 'Extruder1' },
  { from: 'Extruder1', to: 'BAG1' },
];

const reason = (
  code: string,
  name: string,
  category: string,
  extra: Partial<ReasonSpec> = {},
): ReasonSpec => ({
  code,
  name,
  category,
  parent: null,
  oee: 'availability',
  schedule: 'unplanned',
  ...extra,
});

export const LINE_REASONS: readonly ReasonSpec[] = [
  reason('MECH-SEAL', 'Seal failure', 'Mechanical'),
  reason('MECH-BEARING', 'Bearing failure', 'Mechanical'),
  reason('MECH-VIBRATION', 'High vibration trip', 'Mechanical', {
    description: 'Melt gear pump trip on high vibration',
  }),
  reason('MECH-KNIFE', 'Pelletizer knife wear', 'Mechanical'),
  reason('MECH-JAM', 'Mechanical jam', 'Mechanical'),
  reason('PROC-REACTOR', 'Reactor upset', 'Process'),
  reason('PROC-SCREEN', 'Screen pack change', 'Process', {
    description: 'Screen changer blocked; screen pack replaced',
  }),
  reason('PROC-BLOCKAGE', 'Line blockage', 'Process'),
  reason('INSTR-FAULT', 'Instrument fault', 'Instrumentation'),
  reason('PLANNED-MAINT', 'Planned maintenance', 'Planned', {
    schedule: 'planned',
  }),
  reason('UTIL-POWER', 'Power supply loss', 'Utilities', {
    schedule: 'external',
  }),
];

export const LINE_RCA_CAUSES: readonly CauseSpec[] = [
  {
    code: 'ME-CONTROL-TUNING',
    name: 'Control loop tuning did not hold the gear pump suction pressure',
    category: 'Method',
    description: 'Suction pressure control tuned for one grade only',
  },
  {
    code: 'EQ-CUTTER-WEAR',
    name: 'Pelletizer cutter wear beyond the change interval',
    category: 'Equipment',
    description: 'Knives worn past the change interval cut tails and chains',
  },
];
