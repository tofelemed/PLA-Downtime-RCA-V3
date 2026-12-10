import { lazy, Suspense } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageFootStrip } from '@/features/ux-kit/band';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { TAB_ROW_CLASSES, tabLinkClass } from '@/features/ux-kit/page-layout/tab-link-class';
import { useSelectedInView } from '@/features/ux-kit/use-selected-in-view';
import { activeAdminTab, adminTabHref, nextAdminTab, visibleAdminTabs, type AdminTab, type AdminTabSpec } from './model/admin-tabs';
import { PageGate } from './shared/page-gate';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { plantSettingsTarget } from '@/features/settings/plant-settings-target';

const AttributeDefinitionsPanel = lazy(() => import('./attributes/attribute-definitions-panel').then((m) => ({ default: m.AttributeDefinitionsPanel })));
const BrandingSection = lazy(() => import('./branding/branding-section').then((m) => ({ default: m.BrandingSection })));

/**
 * Old `?tab=` addresses (page 62 ruling 15): plants moved to Setup (22 Oct 2026), status automation to the rules (Ask
 * 62.3), Plant settings to Configuration › Plant setup and Loss accounting rules (10 Dec 2026, the anchor decides).
 */
function movedTab(tab: string | null, hash: string): string | undefined {
  if (tab === 'plants') return '/setup/plants';
  if (tab === 'automation') return '/master-data/codes-rules?tab=rules';
  if (tab === 'settings') return plantSettingsTarget(hash);
  return undefined;
}

function TabBody({ tab }: { tab: AdminTab }) {
  if (tab === 'attributes') return <AttributeDefinitionsPanel />;
  return <BrandingSection />;
}

/** The Admin panel's tabs as links in the shared tab look; none when the reader has one tab (ruling 2). */
function AdminTabRow({ tabs, current, level }: { tabs: readonly AdminTabSpec[]; current: AdminTab; level: string | null }) {
  const ref = useSelectedInView<HTMLElement>(current);
  if (tabs.length < 2) return null;
  return (
    <nav ref={ref} aria-label="Admin panel" className={TAB_ROW_CLASSES.nav}>
      <ul className={TAB_ROW_CLASSES.list}>
        {tabs.map(({ key, label }) => (
          <li key={key} className={TAB_ROW_CLASSES.item}>
            <Link to={adminTabHref(key, level)} aria-current={key === current ? 'page' : undefined} className={tabLinkClass(key === current)}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Admin panel (page 62): Custom attributes · Branding, each for its readers, the active one in the URL (`?tab=`). Users
 * are in User management; organizations and plants, Plant settings and Loss accounting rules in Configuration.
 */
export function AdminPage() {
  const capabilities = useCapabilities();
  const { canReachAdminPanel } = capabilities;
  const [params] = useLatestSearchParams();
  const { hash } = useLocation();
  const moved = movedTab(params.get('tab'), hash);
  if (moved) return <Navigate replace to={moved} />;
  // readers of the old Plant settings tab only (loss accounting drafters, plant settings writers): it lives in Configuration now
  if (canReachAdminPanel && visibleAdminTabs(capabilities).length === 0) return <Navigate replace to={plantSettingsTarget(hash)} />;
  return (
    <PageGate title={pageNameOf('/admin')} allowed={canReachAdminPanel} deniedText={`Your roles in this plant do not include ${pageNameOf('/admin')}.`} eyebrow="Administration">
      <AdminScreen />
    </PageGate>
  );
}

function AdminScreen() {
  const capabilities = useCapabilities();
  const [params] = useLatestSearchParams();
  const tabs = visibleAdminTabs(capabilities);
  const active = activeAdminTab(params.get('tab'), tabs);
  const next = active ? nextAdminTab(active.key, tabs) : undefined;
  const level = params.get('level');
  return (
    <Page width="wide">
      <PageHeader eyebrow="Administration" title={pageNameOf('/admin')} />
      {active && <AdminTabRow tabs={tabs} current={active.key} level={level} />}
      {active && (
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <div className="space-y-4">
            <TabBody tab={active.key} />
          </div>
        </Suspense>
      )}
      {next && <PageFootStrip next={{ to: adminTabHref(next.key, level), label: next.label }} />}
    </Page>
  );
}
