import { Link } from 'react-router-dom';
import type { RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { caseHref } from './portfolio-model';

const LINK = 'text-primary underline-offset-2 hover:underline';

/**
 * The row's newest investigations (up to five) behind a closed disclosure "Newest investigations" (ruling 23.4): each its
 * title (opens it), "Actions" and "Loss lines" with today's accessible names. Nothing removed; the cell is two lines
 * until opened.
 */
export function CaseSample({ row }: { row: RcaPortfolioRowView }) {
  if (row.cases.sample.length === 0) return null;
  return (
    <details className="text-xs">
      <summary className="cursor-pointer text-muted-foreground">Newest investigations</summary>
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
