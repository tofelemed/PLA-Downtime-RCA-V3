import { EntityManager } from 'typeorm';
import { loadCadenceRows } from '../../cadence/unit-cadence.loader';
import { loadPlantClock } from '../../calendar/plant-clock.service';
import { cadenceOn, CadenceRow } from '../../domain/cadence/unit-cadence';
import { PlantClockError } from '../../domain/time/plant-clock-error';

/** Whether the unit has an approved PLA cadence row on the operational date of an instant. */
export type CadenceAt = (at: Date) => boolean;

/** The unit's PLA cadence row on the operational date of an instant; null without one. */
export type CadenceRowAt = (at: Date) => CadenceRow | null;

/**
 * The unit's PLA cadence row lookup for readiness (D-P4-2: declared needs a cadence row). A plant without a time zone
 * or a published calendar has no operational date, so no instant has a row.
 */
export async function cadenceRowAt(
  manager: EntityManager,
  scope: { tenantId: string; unitId: string },
): Promise<CadenceRowAt> {
  const rows = await loadCadenceRows(manager, {
    tenantId: scope.tenantId,
    unitIds: [scope.unitId],
  });
  if (rows.length === 0) return () => null;
  const clock = await clockOrNull(manager, scope.tenantId);
  return (at) => {
    const date = clock ? noClockError(() => clock.operationalDateAt(at)) : null;
    return date === null ? null : cadenceOn(rows, scope.unitId, date);
  };
}

/** Whether the unit has an approved PLA cadence row on the operational date of an instant. */
export async function cadenceAt(
  manager: EntityManager,
  scope: { tenantId: string; unitId: string },
): Promise<CadenceAt> {
  const rowAt = await cadenceRowAt(manager, scope);
  return (at) => rowAt(at) !== null;
}

async function clockOrNull(manager: EntityManager, tenantId: string) {
  try {
    return await loadPlantClock(manager, tenantId);
  } catch (error) {
    if (error instanceof PlantClockError) return null;
    throw error;
  }
}

function noClockError(read: () => string): string | null {
  try {
    return read();
  } catch (error) {
    if (error instanceof PlantClockError) return null;
    throw error;
  }
}
