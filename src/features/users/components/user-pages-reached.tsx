import type { UserView } from '@/api/v2/types/administration';
import { useAuth } from '@/contexts/AuthContext';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { sidebarNameOf } from '@/features/auth/navigation-items';
import { reachableModules, userRolesInPlant } from '@/features/permissions/reachable-modules';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';

type ReachedGroup = ReturnType<typeof reachableModules>[number];

/** The page names with " · " between them: each name stays whole, the lines break at the dots (UI review 60.5). */
function PageNames({ names }: { names: readonly string[] }) {
  return (
    <span>
      {names.map((name, i) => (
        <span key={name}>
          {i > 0 && ' · '}
          <span className="whitespace-nowrap">{name}</span>
        </span>
      ))}
    </span>
  );
}

const COLUMNS: ReadonlyArray<DataTableColumn<ReachedGroup>> = [
  { id: 'section', header: 'Menu section', cell: (group) => group.section.label, nowrap: true },
  { id: 'pages', header: 'Pages', cell: (group) => <PageNames names={group.items.map(sidebarNameOf)} /> },
];

/**
 * What the user reaches in this plant (page 60 Ask 60.1, ruling 15; owner 14 Dec 2026 on the shared table): one row
 * per menu section in sidebar order with its pages, derived from the user's plant roles exactly like the menu.
 * Read-only: nothing is stored per user; access changes through the grants in the Plant access card.
 */
export function UserPagesReached({ user }: { user: UserView }) {
  const { session } = useAuth();
  const { selection } = usePlantSelection();
  const acting = selection?.tenant?.id || session?.tenant?.id || null;
  const groups = reachableModules(userRolesInPlant(user, acting));
  return (
    <Section framed title="Pages reached" attributes={{ 'data-testid': 'module-permissions' }}>
      <div data-testid="reachable-modules">
        <DataTable
          caption={`Pages reached by ${user.name}`}
          columns={COLUMNS}
          rows={groups}
          getRowKey={(group) => group.section.key}
          pager="none"
          density="compact"
          empty={{ title: 'No page', text: `${user.name} reaches no page in this plant.` }}
        />
      </div>
    </Section>
  );
}
