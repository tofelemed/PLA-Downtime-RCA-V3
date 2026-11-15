import type { UserView } from '@/api/v2/types/administration';
import { useAuth } from '@/contexts/AuthContext';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { sidebarNameOf } from '@/features/auth/navigation-items';
import { reachableModules, userRolesInPlant } from '@/features/permissions/reachable-modules';
import { useMenuFlags } from '@/features/shell/use-menu-flags';
import { Section } from '@/features/ux-kit/page-layout';
import { pagesReachedHelp } from '../model/user-help';

/** The page names with " · " between them: each name stays whole, the lines break at the dots (UI review 60.5). */
function PageNames({ names }: { names: readonly string[] }) {
  return (
    <span className="text-muted-foreground">
      {names.map((name, i) => (
        <span key={name}>
          {i > 0 && '\u00a0· '}
          <span className="whitespace-nowrap">{name}</span>
        </span>
      ))}
    </span>
  );
}

/**
 * What the user reaches in this plant (page 60 Ask 60.1, ruling 15): the menu sections in sidebar order, one row each
 * ("Section: page · page"), derived from the user's plant roles exactly like the menu. Read-only: nothing is stored per
 * user; access changes through the grants in the Access card.
 */
export function UserPagesReached({ user }: { user: UserView }) {
  const { session } = useAuth();
  const { selection } = usePlantSelection();
  const acting = selection?.tenant?.id || session?.tenant?.id || null;
  const groups = reachableModules(userRolesInPlant(user, acting), useMenuFlags());
  return (
    <Section framed title="Pages reached" help={pagesReachedHelp(user.name)} attributes={{ 'data-testid': 'module-permissions' }}>
      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-testid="modules-none">
          {user.name} reaches no page in this plant.
        </p>
      ) : (
        <ul className="space-y-1.5 text-sm" aria-label={`Pages reached by ${user.name}`} data-testid="reachable-modules">
          {groups.map((group) => (
            <li key={group.section.key}>
              <span className="font-medium">{group.section.label}:</span> <PageNames names={group.items.map(sidebarNameOf)} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
