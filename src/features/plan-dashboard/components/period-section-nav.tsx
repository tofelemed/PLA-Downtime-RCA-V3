import { NavLink, useLocation } from 'react-router-dom';
import { useSelectedInView } from '@/features/ux-kit/use-selected-in-view';
import { cn } from '@/lib/utils';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { sectionsFor } from '../model/period-navigation';

/**
 * Real child-page links keep bookmarks and browser history usable. Each tab carries the navigation state the period
 * was opened with, so the band's exits ("Back to the event", the grid's filters) stay on every tab (page 10 ruling 6).
 * On a phone the tabs are one row that scrolls sideways, the selected tab brought into view (as the analysis menu).
 * With one reachable section (an operator) no tab row is drawn: the section heading shows instead (UI review 10.14).
 */
export function PeriodSectionNav({ basePath, search }: { basePath: string; search: string }) {
  const { canViewAnalysis } = useCapabilities();
  const { state, pathname } = useLocation();
  const ref = useSelectedInView<HTMLElement>(pathname);
  if (sectionsFor(canViewAnalysis).length < 2) return null;
  return (
    <nav ref={ref} aria-label="Period sections" className="relative overflow-x-auto border-b">
      <ul className="-mb-px flex flex-nowrap gap-x-1">
        {sectionsFor(canViewAnalysis).map(({ path, label }) => (
          <li key={path} className="shrink-0">
            <NavLink to={`${basePath}${path ? `/${path}` : ''}${search}`} state={state} end className={({ isActive }) => cn(
              'inline-block whitespace-nowrap border-b-2 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isActive ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}>{label}</NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
