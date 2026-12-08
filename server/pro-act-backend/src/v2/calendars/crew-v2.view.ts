import { UnitMaterialization } from '../../calendar/calendar-materializer.service';
import { CrewRotation } from '../../calendar/entities/crew-rotation.entity';
import { Crew } from '../../calendar/entities/crew.entity';
import { RotationPattern } from '../../domain/calendar/crew-rotation';
import { rotationStarted } from '../../domain/calendar/rotation-conflicts';

export interface CrewV2View {
  id: string;
  siteId: string;
  name: string;
  rowVersion: number;
  createdAt: string;
}

export interface CrewRotationV2View {
  id: string;
  crewId: string;
  pattern: RotationPattern;
  effectiveFrom: string;
  effectiveTo: string | null;
  /**
   * The rotation's first date is the plant's operational date today or earlier (D-P7-2): only its end date
   * may change and it cannot be deleted. Computed on the server.
   */
  started: boolean;
  rowVersion: number;
  createdAt: string;
}

/** A new or changed rotation and the future instances re-assigned because of it. */
export interface CrewRotationCreatedV2View {
  rotation: CrewRotationV2View;
  materialization: UnitMaterialization[];
}

export function toCrewView(crew: Crew): CrewV2View {
  return {
    id: crew.id,
    siteId: crew.siteId,
    name: crew.name,
    rowVersion: crew.rowVersion,
    createdAt: crew.createdAt.toISOString(),
  };
}

/** `today` = the plant's operational date today, null before the plant has a site calendar. */
export function toRotationView(
  rotation: CrewRotation,
  today: string | null,
): CrewRotationV2View {
  return {
    id: rotation.id,
    crewId: rotation.crewId,
    pattern: rotation.pattern,
    effectiveFrom: rotation.effectiveFrom,
    effectiveTo: rotation.effectiveTo,
    started: rotationStarted(rotation.effectiveFrom, today),
    rowVersion: rotation.rowVersion,
    createdAt: rotation.createdAt.toISOString(),
  };
}
