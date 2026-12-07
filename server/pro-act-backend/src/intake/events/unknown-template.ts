import { NormalizationResult } from '../normalization/normalization-handler';
import { FrameResult } from './frame-types';

/**
 * A frame whose template no mapping names (D13): quarantined `unknown_template` with the template and
 * element path to map, never created as an event (a default type would book a full-stop loss). Null for
 * every other frame result.
 */
export function unknownTemplateQuarantine(
  result: FrameResult,
  sourcePath: string,
): NormalizationResult | null {
  if (result.reason !== 'unknown_template') return null;
  const templateName = result.templateName ?? null;
  return {
    status: 'quarantined',
    outcome: 'unmapped',
    errorCode: 'unknown_template',
    detail: {
      reason: `No mapping names template "${templateName ?? '—'}"; give it an event type in the mapping editor of the connection's Discovery and mapping tab (a new attribute mapping version), then replay`,
      templateName,
      sourcePath,
      diagnostics: result.diagnostics,
    },
  };
}
