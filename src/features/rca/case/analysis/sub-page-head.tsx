import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ControlPlaceProvider } from '@/features/ux-kit/controls/control-place';
import { useCaseWorkspace } from '../case-context';

const PARENT_CLASS =
  'shrink-0 text-lg font-medium text-muted-foreground no-underline hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export interface SubPageHeadProps {
  /** the sub page's name ("5-Why", "Add evidence", an evidence item's title) */
  title: string;
  /** the tab the parent link returns to, under the investigation's base path ("/analysis", "/evidence") */
  parentPath: string;
  /** a small status on the title's line (a save state) */
  aside?: ReactNode;
  /** the page's buttons at the right end (Save, Edit …), header-sized */
  actions?: ReactNode;
  testId?: string;
}

/**
 * The title line of an investigation sub page (P03 D16): "<investigation> › <page>", the investigation a plain link
 * back to the tab the page belongs to (keeping the list query), the page's buttons at the right end. A heading of the
 * workspace (h2): the workspace header keeps the page's one h1.
 */
export function SubPageHead({ title, parentPath, aside, actions, testId = 'sub-page-head' }: SubPageHeadProps) {
  const { rca, basePath } = useCaseWorkspace();
  const { search, state } = useLocation();
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2" data-testid={testId}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <Link to={{ pathname: `${basePath}${parentPath}`, search }} state={state} className={PARENT_CLASS} data-testid="sub-page-parent">
          {rca.title}
        </Link>
        <span aria-hidden className="text-lg text-muted-foreground">
          ›
        </span>
        <h2 className="text-lg font-semibold leading-7 tracking-tight">{title}</h2>
        {aside && <span className="ms-1 inline-flex items-center gap-2">{aside}</span>}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">
          <ControlPlaceProvider place="header">{actions}</ControlPlaceProvider>
        </div>
      )}
    </div>
  );
}
