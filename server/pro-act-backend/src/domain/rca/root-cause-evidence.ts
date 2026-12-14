/**
 * D12 (P03, owner 14 Dec 2026): what supports the case's root causes. A typed root cause is supported when an
 * evidence item of the case is linked to it; a written root cause of a case without typed root causes is
 * supported when the case has at least one evidence item.
 */
export interface RootCauseEvidenceFacts {
  /** typed root causes (`rca_causes.kind = 'root'`) none of whose linked ids is an evidence item of the case */
  unsupportedCauseIds: string[];
  /** no typed root cause, a written root cause and no evidence item on the case */
  writtenRootCauseUnsupported: boolean;
}

/** A cause is supported when one of its linked evidence ids is still an evidence item of the case. */
export function supportedByEvidence(
  linkedIds: readonly string[] | null | undefined,
  caseEvidenceIds: ReadonlySet<string>,
): boolean {
  return (linkedIds ?? []).some((id) => caseEvidenceIds.has(id));
}

export interface RootCauseEvidenceInput {
  rootCauses: ReadonlyArray<{
    id: string;
    evidenceIds: readonly string[] | null;
  }>;
  caseEvidenceIds: ReadonlySet<string>;
  /** the case's written root cause (the narrative) */
  rootCause: string | null;
}

/** The D12 facts of a case from its typed root causes, its evidence items and its written root cause. */
export function rootCauseEvidenceFacts(
  input: RootCauseEvidenceInput,
): RootCauseEvidenceFacts {
  const { rootCauses, caseEvidenceIds } = input;
  return {
    unsupportedCauseIds: rootCauses
      .filter(
        (cause) => !supportedByEvidence(cause.evidenceIds, caseEvidenceIds),
      )
      .map((cause) => cause.id),
    writtenRootCauseUnsupported:
      rootCauses.length === 0 &&
      Boolean(input.rootCause?.trim()) &&
      caseEvidenceIds.size === 0,
  };
}
