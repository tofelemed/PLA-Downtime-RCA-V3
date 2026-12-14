import { useState } from 'react';
import type { RcaEvidenceItem } from '@/api/v2/types/rca';
import { useAuth } from '@/contexts/AuthContext';
import { factsOf } from '@/features/ux-kit/errors/error-facts';
import { evidenceItemOf, type EvidenceForm } from '../../model/evidence-form';
import { newItemId } from '../../model/rca-form';
import { useCaseWorkspace } from '../case-context';
import { useCasePatch } from '../use-case-patch';

/**
 * Saves a new or changed evidence item with the case PATCH (the whole evidence list, If-Match = the case version), as
 * before; keeps the saved item for the success screen and the refusal for the failure screen.
 */
export function useEvidenceSave(existing: RcaEvidenceItem | undefined) {
  const { rca } = useCaseWorkspace();
  const { session } = useAuth();
  const patch = useCasePatch();
  const [saved, setSaved] = useState<RcaEvidenceItem | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const save = async (form: EvidenceForm) => {
    setFailure(null);
    const base = existing ?? {
      id: newItemId('ev', rca.evidence),
      collectedAt: new Date().toISOString(),
      collectedBy: session?.user.id ?? null,
      nodeIds: [],
      verifiedBy: null,
      verifiedAt: null,
    };
    const item = evidenceItemOf(form, base);
    const evidence = existing ? rca.evidence.map((entry) => (entry.id === existing.id ? item : entry)) : [...rca.evidence, item];
    try {
      await patch.save({ evidence });
      setSaved(item);
    } catch (error) {
      setFailure(error);
    }
  };
  const clear = () => {
    setSaved(null);
    setFailure(null);
    patch.reset();
  };
  return { save, saved, failure, clear, isPending: patch.isPending };
}

/** Fields of an evidence item per step of the form, to return to the step a refusal names. */
const STEP_FIELDS: ReadonlyArray<[string, RegExp]> = [
  ['classification', /fiveP|severity|category|location|tags|verified/i],
  ['request', /task/i],
  ['files', /attachments/i],
  ['details', /title|type|source|description|occurredAt|assetId|timeSeries/i],
];

/** The step holding the first field the server refused; the first step when it names none. */
export function stepOfFailure(failure: unknown, stepKeys: readonly string[]): number {
  const fields = factsOf(failure).fieldErrors.map((entry) => entry.field);
  const match = STEP_FIELDS.find(([, pattern]) => fields.some((field) => pattern.test(field)));
  const at = match ? stepKeys.indexOf(match[0]) : 0;
  return Math.max(at, 0);
}
