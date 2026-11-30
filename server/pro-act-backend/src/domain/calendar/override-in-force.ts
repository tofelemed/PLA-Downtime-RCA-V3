/** A dated calendar version of one scope (a unit override): its version number and its dates. */
export interface DatedVersion {
  version: number;
  /** first operational date (`YYYY-MM-DD`) */
  effectiveFrom: string;
  /** first date after it (exclusive); null = open-ended */
  effectiveTo: string | null;
}

/** Half-open span of operational dates; `to` null = open-ended. */
interface Span {
  from: string;
  to: string | null;
}

const isEmpty = (span: Span) => span.to !== null && span.to <= span.from;

const minEnd = (a: string | null, b: string): string =>
  a === null || b < a ? b : a;

/** `span` without the dates of `cut` (zero, one or two pieces). */
function minus(span: Span, cut: Span): Span[] {
  const pieces: Span[] = [];
  if (span.from < cut.from) {
    pieces.push({ from: span.from, to: minEnd(span.to, cut.from) });
  }
  if (cut.to !== null && (span.to === null || cut.to < span.to)) {
    const from = span.from > cut.to ? span.from : cut.to;
    pieces.push({ from, to: span.to });
  }
  return pieces.filter((piece) => !isEmpty(piece));
}

/**
 * Whether `candidate` wins resolution (the highest version covering the date) on some date on or after `from`,
 * among the versions of its own scope: its dates from `from` on, minus every date a higher version covers.
 * An old open-ended version superseded by a newer one wins nowhere (Task 1.5, B-1.5 d).
 */
export function winsOnOrAfter(
  candidate: DatedVersion,
  scope: readonly DatedVersion[],
  from: string,
): boolean {
  const start: Span = {
    from: candidate.effectiveFrom > from ? candidate.effectiveFrom : from,
    to: candidate.effectiveTo,
  };
  if (isEmpty(start)) return false;
  const higher = scope.filter((v) => v.version > candidate.version);
  const left = higher.reduce<Span[]>(
    (spans, cut) =>
      spans.flatMap((span) =>
        minus(span, { from: cut.effectiveFrom, to: cut.effectiveTo }),
      ),
    [start],
  );
  return left.length > 0;
}
