import {
  PeriodFinding,
  SourceSegment,
} from '../domain/actuals/period/period-actuals.types';

/**
 * Entries kept in each stored provenance list (`source_segments` and a result's `exceptions`; a summary's `segments`
 * and `findings`) of one row (I08 review 1). Figures never depend on it: quantities, coverage and observed time are
 * computed from the full lists in memory; only what is written is capped. A stored segment is about 216 bytes of
 * jsonb and a finding about 132, so the two lists of a row stay under about 17 MB, well below the ~255 MB jsonb limit.
 */
export const PROVENANCE_ENTRY_MAX = 50_000;

const MARKER_REASON = 'provenance_capped';

/**
 * The lists as stored: at most `PROVENANCE_ENTRY_MAX` segments (the first ones); the first `PROVENANCE_ENTRY_MAX`
 * findings plus the first finding of every code not among them, so every rule keyed on a finding code reads the
 * same; and, when anything was left out, one `too_many_samples` finding of severity `info` with
 * `detail.reason = 'provenance_capped'` and the full counts. Applying it twice changes nothing.
 */
export function cappedProvenance(lists: {
  segments: SourceSegment[];
  findings: PeriodFinding[];
}): { segments: SourceSegment[]; findings: PeriodFinding[] } {
  const { segments, findings } = lists;
  if (
    segments.length <= PROVENANCE_ENTRY_MAX &&
    findings.length <= PROVENANCE_ENTRY_MAX
  ) {
    return lists;
  }
  const kept = cappedFindings(findings);
  if (!kept.some(isMarker)) {
    kept.push({
      code: 'too_many_samples',
      severity: 'info',
      detail: {
        reason: MARKER_REASON,
        limit: PROVENANCE_ENTRY_MAX,
        segments: segments.length,
        findings: findings.length,
      },
    });
  }
  return { segments: segments.slice(0, PROVENANCE_ENTRY_MAX), findings: kept };
}

function cappedFindings(findings: PeriodFinding[]): PeriodFinding[] {
  const kept = findings.slice(0, PROVENANCE_ENTRY_MAX);
  const codes = new Set(kept.map((finding) => finding.code));
  for (const finding of findings.slice(PROVENANCE_ENTRY_MAX)) {
    if (codes.has(finding.code) && !isMarker(finding)) continue;
    codes.add(finding.code);
    kept.push(finding);
  }
  return kept;
}

function isMarker(finding: PeriodFinding): boolean {
  return finding.detail?.reason === MARKER_REASON;
}
