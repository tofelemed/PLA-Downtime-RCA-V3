import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ControlPlaceProvider } from '../controls/control-place';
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
  /**
   * primary actions, right-aligned (one primary button, the rest outline / icon buttons); every control here takes the
   * page-header size (owner 14 Dec 2026: 32 px, 13 px text)
   */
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
  /**
   * a sub-page's parent (owner P01, 13 Dec 2026): the eyebrow line is a plain link to it ("Pending approvals", no
   * arrow), and no breadcrumb trail is drawn. Takes the place of `eyebrow`.
   */
  parent?: { to: string; label: string };
}

const EYEBROW_CLASS = 'text-xs font-semibold uppercase tracking-wide text-muted-foreground';

/** The small line above the title naming the section, on pages without a parent link. */
function Eyebrow({ eyebrow }: Pick<PageHeaderProps, 'eyebrow'>) {
  return eyebrow ? <p className={EYEBROW_CLASS}>{eyebrow}</p> : null;
}

const PARENT_CLASS =
  'shrink-0 text-lg font-medium text-muted-foreground no-underline hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** Owner 13 Dec 2026: a sub-page's title reads as one trail, the parent clickable ("Measurement uncertainty › New budget"). */
function ParentCrumb({ parent }: { parent: { to: string; label: string } }) {
  return (
    <>
      <Link to={parent.to} className={PARENT_CLASS} data-testid="page-parent">
        {parent.label}
      </Link>
      <span aria-hidden className="text-lg text-muted-foreground">
        ›
      </span>
    </>
  );
}

/**
 * Title row of a page: breadcrumb trail (automatic on sub-pages) or back link, the single `<h1>`, a short description, a meta slot (scope,
 * plant, time window) and one actions area. Replaces stacked hero cards and per-page gradients.
 *
 * @example <PageHeader title="Production plans" description="Plans and versions per unit" actions={<Button>New plan</Button>} />
 */
export function PageHeader({ title, eyebrow, description, actions, meta, titleAside, back, breadcrumbs, documentTitle = true, titleHidden = false, parent }: PageHeaderProps) {
  useDocumentTitle(tabTitleOf(title, parent?.label ?? eyebrow), documentTitle);
  if (titleHidden) return <HiddenTitleHeader title={title} actions={actions} />;
  return (
    <header className="space-y-2">
      <HeaderTrail title={title} back={back} breadcrumbs={parent ? false : breadcrumbs} />
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 space-y-1">
          {!parent && <Eyebrow eyebrow={eyebrow} />}
          <TitleLine title={title} titleAside={titleAside} parent={parent} />
          {description && <div className="text-sm text-muted-foreground">{description}</div>}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2">
            <ControlPlaceProvider place="header">{actions}</ControlPlaceProvider>
          </div>
        )}
      </div>
      {meta && <div className="text-sm text-muted-foreground">{meta}</div>}
    </header>
  );
}

/** The tab title: `section · title`, or the title alone. */
const tabTitleOf = (title: string, section: string | undefined) => (section ? `${section} · ${title}` : title);

/** The h1 (18 px, owner 13 Dec 2026), after the parent link when there is one, and a small status on the same line. */
function TitleLine({ title, titleAside, parent }: Pick<PageHeaderProps, 'title' | 'titleAside' | 'parent'>) {
  const heading = <h1 className="text-lg font-semibold leading-7 tracking-tight">{title}</h1>;
  if (!titleAside && !parent) return heading;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {parent && <ParentCrumb parent={parent} />}
      {heading}
      {titleAside && <span className="ms-1">{titleAside}</span>}
    </div>
  );
}

/** A top-level page the sidebar names (owner P01 D5): the h1 for screen readers, and the actions row if there is one. */
function HiddenTitleHeader({ title, actions }: Pick<PageHeaderProps, 'title' | 'actions'>) {
  return (
    <header className={actions ? 'flex flex-wrap items-center justify-end gap-2' : 'sr-only'}>
      <h1 className="sr-only">{title}</h1>
      <ControlPlaceProvider place="header">{actions}</ControlPlaceProvider>
    </header>
  );
}
