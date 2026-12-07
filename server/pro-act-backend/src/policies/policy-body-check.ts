import { WorkflowPolicyError } from '../domain/close/policy-fields';
import { RcaPolicyError } from '../domain/rca/policy-values';
import { PolicyBodyError } from '../periods/policy-body-error';
import { invalid } from '../profiles/profile-errors';
import {
  plantPolicy,
  PlantPolicyBody,
  PlantPolicyKind,
} from './plant-policy-kinds';

/** The body errors the plant-rule parsers throw: a refused rule, never a server fault. */
function isBodyError(error: unknown): error is Error {
  return (
    error instanceof PolicyBodyError ||
    error instanceof RcaPolicyError ||
    error instanceof WorkflowPolicyError
  );
}

/** The body checked by the parser the engine applies; a refused body is 422 INVALID_POLICY naming why. */
export function checkedBody<K extends PlantPolicyKind>(
  kind: K,
  body: unknown,
): PlantPolicyBody<K> {
  try {
    return plantPolicy(kind).parse(body);
  } catch (error: unknown) {
    if (isBodyError(error)) throw invalid('INVALID_POLICY', error.message);
    throw error;
  }
}
