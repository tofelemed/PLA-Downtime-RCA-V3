import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { DataState } from '@/features/ux-kit/data-state';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CodeLibraryBrowser } from './codes/code-library-browser';
import { CodesHeaderActions } from './codes-header-actions';
import { CodesLayout } from './components/codes-layout';
import { useUrlParam } from './hooks/use-url-param';
import { RulesPanel } from './rules/rules-panel';

const TABS = ['codes', 'rules'] as const;
type AdminTab = (typeof TABS)[number];

function CodesAdminScreen() {
  const capabilities = useCapabilities();
  const [tab] = useUrlParam<AdminTab>('tab', TABS, 'codes');
  return (
    <CodesLayout alsoAllowed={capabilities.canViewOperations} actions={<CodesHeaderActions tab={tab} />}>
      <div className="space-y-4" data-testid="codes-admin" data-tab={tab}>
        {tab === 'rules' ? <RulesPanel /> : <CodeLibraryBrowser />}
      </div>
    </CodesLayout>
  );
}

/**
 * Codes and declarative rules (plan 3.8) at `/master-data/codes-rules` (`?tab=rules` for the rules): Configuration ›
 * Codes & failures with its tabs and the tab's add action ("New code", "New rule") top right (owner 14 Dec 2026); the
 * list's filters sit in its card head.
 */
export function CodesAdminPage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to manage its codes and rules." />;
  return <CodesAdminScreen />;
}
