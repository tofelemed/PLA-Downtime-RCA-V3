import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { DataState } from '@/features/ux-kit/data-state';
import { MasterDataLayout } from '@/features/master-data/components/master-data-layout';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CodeLibraryBrowser } from './codes/code-library-browser';
import { useUrlParam } from './hooks/use-url-param';
import { RulesPanel } from './rules/rules-panel';

const TABS = ['codes', 'rules'] as const;
type AdminTab = (typeof TABS)[number];

/** The title follows the tab of the area's row, as in Plant & equipment (owner D27, UI review 50.2); the refusal and the browser tab read it too. */
const TAB_TITLES: Readonly<Record<AdminTab, string>> = { codes: 'Code libraries', rules: 'Rules' };

function CodesAdminScreen() {
  const capabilities = useCapabilities();
  const [tab] = useUrlParam<AdminTab>('tab', TABS, 'codes');
  return (
    <MasterDataLayout alsoAllowed={capabilities.canViewOperations} title={TAB_TITLES[tab]} eyebrow="Configuration">
      {/* the lists are tabs of the area's one tab row (Code libraries · Rules · Failure dictionary), no nested tabs */}
      <div className="space-y-6" data-testid="codes-admin" data-tab={tab}>
        {tab === 'rules' ? <RulesPanel /> : <CodeLibraryBrowser />}
      </div>
    </MasterDataLayout>
  );
}

/**
 * Codes and declarative rules (plan 3.8) at `/master-data/codes-rules`: the plant's code libraries (tree, versions,
 * retire with impact, default mappings) and the server-side rule builder with simulation and versions. Page 50: the
 * eyebrow and the title only; the add actions sit in the list cards.
 */
export function CodesAdminPage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to manage its codes and rules." />;
  return <CodesAdminScreen />;
}
