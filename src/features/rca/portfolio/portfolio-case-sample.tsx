import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import type { RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { caseHref } from './portfolio-model';

const LINK = 'text-primary underline-offset-2 hover:underline';

/** Opening the disclosure is not a click on the row (the row opens the code's investigations). */
const keepInCell = (event: MouseEvent) => event.stopPropagation();

/**
 * The row's newest investigations (up to five) behind a closed disclosure "Show n" (ruling 23.4): each its title (opens
 * it), "Actions" and "Loss lines" with today's accessible names. Nothing removed; the cell is one line until opened.
 */
export function CaseSample({ row }: { row: RcaPortfolioRowView }) {
  const { number } = useNumberFormat();
  if (row.cases.sample.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <details className="text-xs" data-testid="portfolio-sample">
      <summary className="cursor-pointer whitespace-nowrap text-muted-foreground" onClick={keepInCell} aria-label="Newest investigations">
        Show {number(row.cases.sample.length)}
      </summary>
      <ul className="mt-1 space-y-1">
        {row.cases.sample.map((c) => (
          <li key={c.id} className="flex flex-wrap gap-x-2 gap-y-0.5">
            <Link to={caseHref(c.id)} className={LINK} data-testid="portfolio-case-link">
              {c.title}
              <ExitGlyph className="h-3 w-3" />
            </Link>
            <Link to={caseHref(c.id, 'actions')} className={LINK} aria-label={`Actions of ${c.title}`}>
              Actions
            </Link>
            <Link to={caseHref(c.id, 'links')} className={LINK} aria-label={`Loss lines and events of ${c.title}`}>
              Loss lines
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
