import {
  rootCauseEvidenceFacts,
  supportedByEvidence,
} from './root-cause-evidence';

describe('root-cause evidence (P03 D12)', () => {
  const evidence = new Set(['ev-1', 'ev-2']);

  it('a cause is supported when one linked id is still an evidence item of the case', () => {
    expect(supportedByEvidence(['ev-9', 'ev-2'], evidence)).toBe(true);
    expect(supportedByEvidence(['ev-9'], evidence)).toBe(false);
    expect(supportedByEvidence([], evidence)).toBe(false);
    expect(supportedByEvidence(null, evidence)).toBe(false);
  });

  it('lists the typed root causes without supporting evidence', () => {
    expect(
      rootCauseEvidenceFacts({
        rootCauses: [
          { id: 'c1', evidenceIds: ['ev-1'] },
          { id: 'c2', evidenceIds: [] },
          { id: 'c3', evidenceIds: ['removed'] },
        ],
        caseEvidenceIds: evidence,
        rootCause: 'Seal worn',
      }),
    ).toEqual({
      unsupportedCauseIds: ['c2', 'c3'],
      writtenRootCauseUnsupported: false,
    });
  });

  it('a written root cause without typed root causes is unsupported only when the case has no evidence item', () => {
    const facts = (caseEvidenceIds: Set<string>, rootCause: string | null) =>
      rootCauseEvidenceFacts({ rootCauses: [], caseEvidenceIds, rootCause })
        .writtenRootCauseUnsupported;
    expect(facts(new Set(), 'Seal worn')).toBe(true);
    expect(facts(evidence, 'Seal worn')).toBe(false);
    expect(facts(new Set(), '  ')).toBe(false);
    expect(facts(new Set(), null)).toBe(false);
  });
});
