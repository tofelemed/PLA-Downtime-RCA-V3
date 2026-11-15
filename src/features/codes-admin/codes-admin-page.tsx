import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { DataState } from '@/features/ux-kit/data-state';
import { PageFootStrip } from '@/features/ux-kit/band';
import { MasterDataLayout } from '@/features/master-data/components/master-data-layout';
import { MASTER_DATA_SECTIONS } from '@/features/master-data/components/master-data-sections';
import { RULES_TAB_PATH } from '@/features/master-data/components/master-data-tabs';
import type { Capabilities } from '@/features/auth/capabilities';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CodeLibraryBrowser } from './codes/code-library-browser';
import { useUrlParam } from './hooks/use-url-param';
import { RulesPanel } from './rules/rules-panel';

const TABS = ['codes', 'rules'] as const;
type AdminTab = (typeof TABS)[number];

const DICTIONARY_PATH = '/master-data/failure-dictionary';

/** The title follows the tab of the area's row, as in Plant & equipment (owner D27, UI review 50.2); the refusal and the browser tab read it too. */
const TAB_TITLES: Readonly<Record<AdminTab, string>> = { codes: 'Code libraries', rules: 'Rules' };

/** "Next: …" in work order (page 50 ruling 15): codes → the rules that use them → the failure vocabulary, if readable. */
function nextOf(tab: AdminTab, capabilities: Capabilities): { to: string; label: string } | undefined {
  if (tab === 'codes') return { to: RULES_TAB_PATH, label: 'Rules' };
  const dictionary = MASTER_DATA_SECTIONS.find((section) => section.to === DICTIONARY_PATH);
  return dictionary?.visible(capabilities) ? { to: DICTIONARY_PATH, label: dictionary.label } : undefined;
}

function CodesAdminScreen() {
  const capabilities = useCapabilities();
  const [tab] = useUrlParam<AdminTab>('tab', TABS, 'codes');
  const next = nextOf(tab, capabilities);
  return (
    <MasterDataLayout alsoAllowed={capabilities.canViewOperations} title={TAB_TITLES[tab]} eyebrow="Configuration">
      {/* the lists are tabs of the area's one tab row (Code libraries · Rules · Failure dictionary), no nested tabs */}
      <div className="space-y-6" data-testid="codes-admin" data-tab={tab}>
        {tab === 'rules' ? <RulesPanel /> : <CodeLibraryBrowser />}
        {next && <PageFootStrip next={next} testId="codes-foot" />}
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
