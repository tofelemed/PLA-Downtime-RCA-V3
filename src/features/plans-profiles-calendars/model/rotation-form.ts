import { cycleOf, cycleText } from './crew-cycle';

/** The fields of the "Add rotation" dialog (ISO dates, the cycle as typed). */
export interface RotationValues {
  crewId: string;
  cycle: string;
  anchorDate: string;
  effectiveFrom: string;
}

const REQUIRED: Readonly<Record<keyof RotationValues, string>> = {
  crewId: 'Choose a crew.',
  cycle: 'Enter the shift cycle.',
  anchorDate: 'Enter cycle day 1.',
  effectiveFrom: 'Enter the date it applies from.',
};

/** The message under each empty field (the server checks the rest). */
export function rotationErrors(values: RotationValues): Partial<Record<keyof RotationValues, string>> {
  const keys = Object.keys(REQUIRED) as (keyof RotationValues)[];
  return Object.fromEntries(keys.filter((key) => !values[key].trim()).map((key) => [key, REQUIRED[key]]));
}

/** The fields of the "Change rotation" dialog: the end date always, the rest only before the rotation starts. */
export interface RotationEditValues {
  cycle: string;
  anchorDate: string;
  effectiveFrom: string;
  /** '' = no end */
  effectiveTo: string;
}

interface StoredRotation {
  pattern: { anchorDate: string; cycle: ReadonlyArray<string | null> };
  effectiveFrom: string;
  effectiveTo: string | null;
  started: boolean;
}

export function rotationEditValuesOf(rotation: StoredRotation): RotationEditValues {
  return {
    cycle: cycleText(rotation.pattern.cycle),
    anchorDate: rotation.pattern.anchorDate,
    effectiveFrom: rotation.effectiveFrom,
    effectiveTo: rotation.effectiveTo ?? '',
  };
}

/**
 * PATCH body with only what changed. A started rotation sends the end date only (the server says whether it
 * started; the browser never computes it). An empty end date is `null` (no end).
 */
export function rotationChangeBody(
  rotation: StoredRotation,
  values: RotationEditValues,
): { effectiveTo?: string | null; effectiveFrom?: string; pattern?: { anchorDate: string; cycle: Array<string | null> } } {
  const effectiveTo = values.effectiveTo.trim() === '' ? null : values.effectiveTo;
  const body: ReturnType<typeof rotationChangeBody> = {};
  if (effectiveTo !== rotation.effectiveTo) body.effectiveTo = effectiveTo;
  if (rotation.started) return body;
  if (values.effectiveFrom !== rotation.effectiveFrom) body.effectiveFrom = values.effectiveFrom;
  const stored = rotationEditValuesOf(rotation);
  if (values.cycle !== stored.cycle || values.anchorDate !== stored.anchorDate) {
    body.pattern = { anchorDate: values.anchorDate, cycle: cycleOf(values.cycle) };
  }
  return body;
}
