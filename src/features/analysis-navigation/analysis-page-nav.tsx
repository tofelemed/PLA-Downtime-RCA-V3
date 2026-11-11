import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { analysisHref } from './analysis-pages';

interface AnalysisPageNavProps {
  label: string;
  pages: readonly { path: string; label: string }[];
}

/**
 * The tab row of the PLA and Downtime pages: real page links, so they work with a collapsed sidebar, the keyboard,
 * Back and shared URLs. The selected tab is surface.selected with action.primary text (skill §13 rule 7).
 */
export function AnalysisPageNav({ label, pages }: AnalysisPageNavProps) {
  const location = useLocation();
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1 border-b pb-2">
      {pages.map((page) => {
        const current = location.pathname === page.path;
        return (
          <Link
            key={page.path}
            to={analysisHref(page.path, location)}
            aria-current={current ? 'page' : undefined}
            className={cn('rounded-md px-3 py-2 text-sm font-medium', current ? 'bg-surface-selected font-semibold text-action-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground')}
          >
            {page.label}
          </Link>
        );
      })}
    </nav>
  );
}
