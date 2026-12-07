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

/** A half-open span of operational dates (`to` null = open-ended). */
export type DateSpan = Span;

/**
 * Whether `candidate` wins resolution (the highest version covering the date) on some date of `span`, among the
 * versions of its own scope: its dates inside `span`, minus every date a higher version covers. An old
 * open-ended version superseded by a newer one wins nowhere after the newer one starts (Task 1.5, B-1.5 d).
 */
export function winsWithin(
  candidate: DatedVersion,
  scope: readonly DatedVersion[],
  span: DateSpan,
): boolean {
  const from =
    candidate.effectiveFrom > span.from ? candidate.effectiveFrom : span.from;
  const to =
    span.to === null
      ? candidate.effectiveTo
      : minEnd(candidate.effectiveTo, span.to);
  const start: Span = { from, to };
  if (isEmpty(start)) return false;
  const higher = scope.filter((v) => v.version > candidate.version);
  const left = higher.reduce<Span[]>(
    (spans, cut) =>
      spans.flatMap((piece) =>
        minus(piece, { from: cut.effectiveFrom, to: cut.effectiveTo }),
      ),
    [start],
  );
  return left.length > 0;
}

/** `winsWithin` from `from` on, open-ended. */
export function winsOnOrAfter(
  candidate: DatedVersion,
  scope: readonly DatedVersion[],
  from: string,
): boolean {
  return winsWithin(candidate, scope, { from, to: null });
}
