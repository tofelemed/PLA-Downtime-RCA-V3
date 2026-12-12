import type { ReactNode } from 'react';
import { HeaderTrail } from './header-trail';
import type { Crumb } from './route-trail';
import { useDocumentTitle } from './use-document-title';

export interface PageHeaderProps {
  /** the page's single `<h1>`; also the browser tab title */
  title: string;
  /**
   * the small line above the title naming the section ("Production loss analysis"); owner page pattern
   * (11 Nov 2026): a header is the eyebrow and the title. The tab title reads `eyebrow · title`.
   */
  eyebrow?: string;
  description?: ReactNode;
  /** primary actions, right-aligned (one primary button, the rest outline / icon buttons) */
  actions?: ReactNode;
  /** opt-in: a small status (e.g. a Provisional badge) on the title's line, after the h1 */
  titleAside?: ReactNode;
  /** scope / plant / time-window slot under the title */
  meta?: ReactNode;
  /** link to the parent page, e.g. `{ to: '/planning', label: 'Planning' }` */
  back?: { to: string; label: string };
  /**
   * breadcrumb trail above the title (UX audit B-3). Left out, sub-pages get one from the route:
   * menu item › `back` › `title` (module pages get none). `false` keeps only the back link.
   */
  breadcrumbs?: readonly Crumb[] | false;
  /** default true: set `document.title` to `${title} · <app name>` (the only place tab titles are set) */
  documentTitle?: boolean;
  /**
   * opt-in (owner P01 D5, 12 Dec 2026): a top-level page the sidebar already names shows no eyebrow and no title; the
   * h1 stays for screen readers and the tab title is unchanged. Actions, if any, keep the top row.
   */
  titleHidden?: boolean;
}

/**
 * Title row of a page: breadcrumb trail (automatic on sub-pages) or back link, the single `<h1>`, a short description, a meta slot (scope,
 * plant, time window) and one actions area. Replaces stacked hero cards and per-page gradients.
 *
 * @example <PageHeader title="Production plans" description="Plans and versions per unit" actions={<Button>New plan</Button>} />
 */
export function PageHeader({ title, eyebrow, description, actions, meta, titleAside, back, breadcrumbs, documentTitle = true, titleHidden = false }: PageHeaderProps) {
  useDocumentTitle(eyebrow ? `${eyebrow} · ${title}` : title, documentTitle);
  if (titleHidden) return <HiddenTitleHeader title={title} actions={actions} />;
  return (
    <header className="space-y-2">
      <HeaderTrail title={title} back={back} breadcrumbs={breadcrumbs} />
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 space-y-1">
          {eyebrow && <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{eyebrow}</p>}
          {titleAside ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
              {titleAside}
            </div>
          ) : (
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          )}
          {description && <div className="text-sm text-muted-foreground">{description}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {meta && <div className="text-sm text-muted-foreground">{meta}</div>}
    </header>
  );
}

/** A top-level page the sidebar names (owner P01 D5): the h1 for screen readers, and the actions row if there is one. */
function HiddenTitleHeader({ title, actions }: Pick<PageHeaderProps, 'title' | 'actions'>) {
  return (
    <header className={actions ? 'flex flex-wrap items-center justify-end gap-2' : 'sr-only'}>
      <h1 className="sr-only">{title}</h1>
      {actions}
    </header>
  );
}
