import { analysisHref } from '@/features/analysis-navigation/analysis-pages';
import { Link, useLocation } from 'react-router-dom';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { preloadRoute } from '@/app/routes';
import { sidebarNameOf, type NavigationItem } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { cn } from '@/lib/utils';
import { usePendingApprovalsCount } from './pending-approvals-badge';

export interface SidebarLinkProps {
  item: NavigationItem;
  collapsed: boolean;
  active: boolean;
  /** called after a click (the drawer closes on navigation) */
  onNavigate?: () => void;
}

/**
 * The rail is icon-only, so the link is named by `aria-label`. Expanded, a short label keeps the full
 * name only when the name contains it (WCAG 2.5.3 label in name); otherwise the visible label is the name.
 */
function accessibleNameOf(item: NavigationItem, collapsed: boolean, badge?: string): string | undefined {
  if (badge) return `${item.name}, ${badge} to approve`;
  if (collapsed) return item.name;
  if (!item.label || item.label === item.name) return undefined;
  return item.name.toLowerCase().includes(item.label.toLowerCase()) ? item.name : undefined;
}

/** My work holds the approvals (To approve, owner 13 Dec 2026): its link names the pending count for approvers. */
const MY_WORK_HREF = '/my-queue';

/**
 * One menu link: the label only, or on the collapsed rail the icon only (named by `aria-label`, with a
 * tooltip). For an approver the My work link names the pending approvals count for screen readers; the number itself
 * shows once, on the header's approvals icon (owner rule: each fact once).
 */
export function SidebarLink(props: SidebarLinkProps) {
  return props.item.href === MY_WORK_HREF ? <MyWorkLink {...props} /> : <MenuLink {...props} />;
}

function MyWorkLink(props: SidebarLinkProps) {
  const { canReachApprovals } = useCapabilities();
  return canReachApprovals ? <ApprovalsCountLink {...props} /> : <MenuLink {...props} />;
}

function ApprovalsCountLink(props: SidebarLinkProps) {
  return <MenuLink {...props} badge={usePendingApprovalsCount()} />;
}

/**
 * Expanded, long labels wrap to two lines with the full name as `title` (UX audit B-1). Hover or focus
 * starts downloading the page chunk. A plain `Link`: the current page comes only from the menu's own `active`
 * (`activeNavItem`, longest match), never from the router's prefix match, which marked "Connectivity" current on its
 * nested pages and missed the pages an entry claims through `activeAlso` (UI review 57.1).
 */
function MenuLink({ item, collapsed, active, onNavigate, badge }: SidebarLinkProps & { badge?: string }) {
  const Icon = item.icon;
  const location = useLocation();
  const link = (
    <Link
      to={analysisHref(item.href, location)}
      onClick={onNavigate}
      aria-label={accessibleNameOf(item, collapsed, badge)}
      title={collapsed ? undefined : item.name}
      aria-current={active ? 'page' : undefined}
      onMouseEnter={() => preloadRoute(item.href)}
      onFocus={() => preloadRoute(item.href)}
      className={cn(
        'relative flex items-center gap-3 rounded-md text-sm font-medium transition-colors',
        collapsed ? 'mx-auto h-10 w-10 justify-center' : 'px-3 py-2',
        active
          ? 'bg-sidebar-active-bg font-semibold text-sidebar-active-fg before:absolute before:inset-y-1 before:left-0 before:w-[3px] before:rounded-full before:bg-sidebar-active-bar'
          : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground',
      )}
    >
      {/* the icon takes its label's colour in every state (skill §13 rule 2) */}
      {collapsed && <Icon className="h-5 w-5 shrink-0" aria-hidden />}
      {!collapsed && <span className="line-clamp-2 min-w-0 flex-1 break-words leading-snug">{sidebarNameOf(item)}</span>}
    </Link>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" className="max-w-xs">
        <div className="font-medium">{item.name}</div>
        <div className="text-xs text-muted-foreground">{item.description}</div>
      </TooltipContent>
    </Tooltip>
  );
}
