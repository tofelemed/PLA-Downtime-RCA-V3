import { labelOf, SLICE_FLAG_TONES } from '@/features/ux-kit/labels';
import { isDataFlag } from './candidate-derivation';
import { FLAG_LABELS } from './display';
import { RESIDUAL_STATE_FLAGS } from './residual-state';

/** A slice's flags in words: the ones a reviewer must look at, and the information (page 10 ruling 14). */
export interface SliceFlagGroups {
  review: string[];
  info: string[];
}

/**
 * The flags shown on the statement card's checks line: value-carrying flags are shown as data elsewhere and the
 * residual state by its badge, so both are left out; review flags (`SLICE_FLAG_TONES`) become warning badges.
 */
export function sliceFlagGroups(flags: readonly string[]): SliceFlagGroups {
  const shown = flags.filter((flag) => !isDataFlag(flag) && !RESIDUAL_STATE_FLAGS.has(flag));
  return {
    review: shown.filter((flag) => SLICE_FLAG_TONES[flag]).map((flag) => labelOf(FLAG_LABELS, flag)),
    info: shown.filter((flag) => !SLICE_FLAG_TONES[flag]).map((flag) => labelOf(FLAG_LABELS, flag)),
  };
}
