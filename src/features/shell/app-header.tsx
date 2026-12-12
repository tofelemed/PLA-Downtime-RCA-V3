import type { BrandingView } from '@/api/v2/types/administration';
import { PlantSelector } from '@/features/plant-selector/plant-selector';
import { NotificationBell } from '@/features/notifications/notification-bell';
import { UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { HeaderApprovals } from './header-approvals';
import { HeaderBrand } from './header-brand';
import { HeaderWindow } from './header-window';
import { CONTENT_INSET_CLASS, sidebarWidthClass } from './sidebar-width';
import { ThemeToggle } from './theme-toggle';
import { UserBadge } from './user-badge';

/**
 * The one-row app header (h-14, sticky): brand, plant scope with the time window (owner P01 D2), pending approvals, in-app notifications (SLA escalations) and the user. No dead controls: search and settings return only when they work.
 * The app name is not a heading — every page owns its single `<h1>` (PageHeader).
 */
export interface AppHeaderProps {
  /** below 1024 px: the button that opens the navigation drawer (UX audit H-1) */
  navigation?: { open: boolean; onOpen: () => void };
  branding?: BrandingView;
  /** from 1024 px: the sidebar's state, so the brand cell matches its width and the hierarchy lines up with the page */
  rail?: { collapsed: boolean };
}

function MenuButton({ open, onOpen }: { open: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Open navigation"
      aria-expanded={open}
      aria-controls="navigation-drawer"
      className="-ml-1 shrink-0 rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
    >
      <UiIcon.expandSidebar className="h-5 w-5" aria-hidden />
    </button>
  );
}

/** Brand cell exactly as wide as the sidebar (same edge line), then the hierarchy at the page content's inset. */
function RailStart({ branding, collapsed }: { branding: BrandingView | undefined; collapsed: boolean }) {
  return (
    <>
      <div
        className={cn(
          'flex h-full shrink-0 items-center border-r border-sidebar-border bg-sidebar transition-[width] duration-200',
          sidebarWidthClass(collapsed),
          collapsed ? 'justify-center' : 'px-3',
        )}
      >
        <HeaderBrand branding={branding} compact={collapsed} />
      </div>
      <div className={cn('flex min-w-0 items-center gap-2', CONTENT_INSET_CLASS)}>
        <PlantSelector />
        <HeaderWindow />
      </div>
    </>
  );
}

/** Below 1024 px (no sidebar): menu button, brand, divider, hierarchy. */
function DrawerStart({ branding, navigation }: Pick<AppHeaderProps, 'branding' | 'navigation'>) {
  return (
    <>
      {navigation && <MenuButton open={navigation.open} onOpen={navigation.onOpen} />}
      <HeaderBrand branding={branding} />
      <span className="h-6 w-px shrink-0 bg-border" aria-hidden />
      <div className="flex min-w-0 items-center gap-2">
        <PlantSelector />
        <HeaderWindow />
      </div>
    </>
  );
}

export function AppHeader({ navigation, branding, rail }: AppHeaderProps) {
  return (
    // page surface with the border token edge, as the sidebar (skill components.md); no stored brand colour (owner D3)
    <header
      className={cn(
        'sticky top-0 z-header flex h-14 items-center border-b bg-canvas print:hidden',
        rail ? 'pr-3 sm:pr-4' : 'gap-2 px-3 sm:gap-4 sm:px-4',
      )}
    >
      {rail ? <RailStart branding={branding} collapsed={rail.collapsed} /> : <DrawerStart branding={branding} navigation={navigation} />}
      {/* below 640 px the 40 px buttons sit 4 px apart, so the plant switcher keeps its room (UI review 33.5) */}
      <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-3">
        <ThemeToggle />
        <HeaderApprovals />
        <NotificationBell />
        <UserBadge />
      </div>
    </header>
  );
}
