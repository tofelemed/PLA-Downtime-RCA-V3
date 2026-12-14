import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { DataState } from '@/features/ux-kit/data-state';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CodeLibraryBrowser } from './codes/code-library-browser';
import { CodesLayout } from './components/codes-layout';
import { useUrlParam } from './hooks/use-url-param';
import { RulesPanel } from './rules/rules-panel';

const TABS = ['codes', 'rules'] as const;
type AdminTab = (typeof TABS)[number];

function CodesAdminScreen() {
  const capabilities = useCapabilities();
  const [tab] = useUrlParam<AdminTab>('tab', TABS, 'codes');
  return (
    <CodesLayout alsoAllowed={capabilities.canViewOperations}>
      <div className="space-y-4" data-testid="codes-admin" data-tab={tab}>
        {tab === 'rules' ? <RulesPanel /> : <CodeLibraryBrowser />}
      </div>
    </CodesLayout>
  );
}

/**
 * Codes and declarative rules (plan 3.8) at `/master-data/codes-rules` (`?tab=rules` for the rules): Configuration ›
 * Codes & failures with its tabs top right; each list's card head holds its filters on the left and its add action ("New
 * code", "New rule") at the right end (owner 14 Dec 2026).
 */
export function CodesAdminPage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to manage its codes and rules." />;
  return <CodesAdminScreen />;
}
