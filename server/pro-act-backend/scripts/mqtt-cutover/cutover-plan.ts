import { parseCliArgs, stringFlag } from '../../src/common/cli/cli-args';

/**
 * Pure parts of the MQTT cutover script (trap 1 of plans/MQTT_SIMPLIFICATION.md): its arguments and which open unit
 * state mappings it ends at the switch instant.
 */

/** `audit_log` service and action of the entries the script writes. */
export const CUTOVER_SERVICE = 'maintenance_script';
export const MAPPING_ENDED_ACTION = 'unit_state_mapping.ended';
export const SCRIPT_NAME = 'mqtt-cutover/end-unit-state-mappings';
export const CUTOVER_REASON =
  'MQTT cutover: OT no longer sends measurements, so the unit state mapping ends at the switch instant (owner decision 2026-12-12)';

export type CutoverArgs =
  | { tenant: string; at: Date; dryRun: true }
  | {
      tenant: string;
      at: Date;
      dryRun: false;
      actor: string;
      confirmDatabase: string;
    };

const ISO_INSTANT =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * `--tenant <code or uuid> --at <ISO instant with offset> [--dry-run]`; a write also needs `--actor "<name>"` and
 * `--confirm-database <db>` (the connected database).
 */
export function parseCutoverArgs(argv: readonly string[]): CutoverArgs {
  const args = parseCliArgs(argv);
  const tenant = stringFlag(args, 'tenant');
  const atText = stringFlag(args, 'at');
  if (!tenant) throw new Error('--tenant <tenant code or uuid> is required');
  if (!atText || !ISO_INSTANT.test(atText)) {
    throw new Error(
      '--at <instant> is required, as ISO 8601 with a zone (e.g. 2026-12-20T06:00:00+03:30)',
    );
  }
  const at = new Date(atText);
  if (Number.isNaN(at.getTime()))
    throw new Error(`--at ${atText} is not a valid instant`);
  if (args.flags['dry-run'] === true) return { tenant, at, dryRun: true };
  const actor = stringFlag(args, 'actor');
  const confirmDatabase = stringFlag(args, 'confirm-database');
  if (!actor || !confirmDatabase) {
    throw new Error(
      'a write needs --actor "<name>" and --confirm-database <database name>; use --dry-run to only list',
    );
  }
  return { tenant, at, dryRun: false, actor, confirmDatabase };
}

/** An open unit state mapping as the script reads it. */
export interface OpenMapping {
  id: string;
  unitId: string;
  unitCode: string;
  version: number;
  effectiveFrom: Date;
}

export interface CutoverPlan {
  /** mappings that started before the instant: ended at it */
  toEnd: OpenMapping[];
  /** mappings that start at or after the instant: they cannot end there (interval check); nothing is written */
  blocked: OpenMapping[];
}

/** Splits the open mappings into those ended at the instant and those that start too late to end there. */
export function planCutover(
  open: readonly OpenMapping[],
  at: Date,
): CutoverPlan {
  const ordered = [...open].sort(
    (a, b) => a.unitCode.localeCompare(b.unitCode) || a.version - b.version,
  );
  return {
    toEnd: ordered.filter((m) => m.effectiveFrom < at),
    blocked: ordered.filter((m) => m.effectiveFrom >= at),
  };
}

/** One line per mapping, for the dry run and the run log. */
export function describeMapping(mapping: OpenMapping, at: Date): string {
  return `${mapping.unitCode} mapping v${mapping.version} (${mapping.id}): ${mapping.effectiveFrom.toISOString()} → open; ends ${at.toISOString()}`;
}

/** The `detail` of a mapping's audit entry. */
export function auditDetail(
  mapping: OpenMapping,
  run: { at: Date; actor: string },
): Record<string, string | number> {
  return {
    script: SCRIPT_NAME,
    actor: run.actor,
    unitId: mapping.unitId,
    unitCode: mapping.unitCode,
    version: mapping.version,
    effectiveFrom: mapping.effectiveFrom.toISOString(),
    effectiveTo: run.at.toISOString(),
  };
}
