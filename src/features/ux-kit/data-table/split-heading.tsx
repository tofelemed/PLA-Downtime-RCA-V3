export interface SplitHeadingProps {
  /** the heading's lines, each on its own line (the same words as the one-line heading) */
  lines: readonly string[];
  /** a limit the whole column shares (e.g. the valuation view), muted and in normal case under the lines */
  whole?: string;
}

/**
 * A long column heading split over lines with the same words (UI review X5 d, from page 8): a narrow table keeps
 * its figures in view instead of giving one heading the card's width. Give the column a `headerLabel` with the
 * one-line wording, so the accessible name does not change.
 */
export function SplitHeading({ lines, whole }: SplitHeadingProps) {
  return (
    <>
      {lines.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
      {whole && <span className="mt-0.5 block font-normal normal-case tracking-normal text-muted-foreground">{whole}</span>}
    </>
  );
}
