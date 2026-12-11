import { useRevokeScope, useUserScopes } from '@/api/v2/queries/administration-users';
import type { UserScopeView } from '@/api/v2/types/administration';
import { Button } from '@/components/ui/button';
import { useCommandFeedback } from '@/features/admin/shared/use-command-feedback';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { IconButton } from '@/features/ux-kit/icon-button';
import { labelOf, roleLabel, SCOPE_KIND_LABELS, SCOPE_LOCK_LABELS, SCOPE_LOCK_SHORT } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { useShowsSites } from '@/features/ux-kit/use-shows-sites';
import { ActionIcon } from '@/lib/icons';
import { accessHelp } from '../model/user-help';
import { GrantScopeDialog } from './grant-scope-dialog';

interface GrantProps {
  scope: UserScopeView;
  userName: string;
  canWrite: boolean;
  /** a phone row: a small outline "Remove" instead of the icon */
  stacked?: boolean;
}

function whereTextOf(scope: UserScopeView, showsSites: boolean): string {
  if (scope.scopeKind === 'tenant') return labelOf(SCOPE_KIND_LABELS, 'tenant');
  // the one site of a plant holds all its units; the Site level itself is hidden
  if (scope.scopeKind === 'site' && !showsSites) return 'All units';
  return scope.scopeName ?? labelOf(SCOPE_KIND_LABELS, scope.scopeKind);
}
const granterOf = (scope: UserScopeView) => scope.createdByName ?? 'Not recorded';

/** The lock words, short, with the full sentence on hover and for screen readers (ruling 14); else Remove. */
function ChangeCell({ scope, userName, canWrite, stacked = false }: GrantProps) {
  const revoke = useRevokeScope();
  const feedback = useCommandFeedback();
  if (scope.lock) {
    const full = labelOf(SCOPE_LOCK_LABELS, scope.lock);
    return (
      <span className="text-xs text-muted-foreground">
        <span aria-hidden="true" title={full}>
          {labelOf(SCOPE_LOCK_SHORT, scope.lock)}
        </span>
        <span className="sr-only">{full}</span>
      </span>
    );
  }
  if (!canWrite) return null;
  const label = `Remove ${roleLabel(scope.role)} access`;
  const trigger = stacked ? (
    <Button variant="outline" size="sm" aria-label={label}>
      Remove
    </Button>
  ) : (
    <IconButton icon={ActionIcon.remove} label={label} />
  );
  return (
    <ConfirmDialog
      trigger={trigger}
      title={`Remove ${roleLabel(scope.role)} access from ${userName}?`}
      description="The user loses this role here at once. The change is recorded in the audit log."
      confirmLabel="Remove access"
      destructive
      onConfirm={() => feedback(() => revoke.submit(scope.id), 'Access removed')}
    />
  );
}

function useColumns(userName: string, canWrite: boolean, wide: boolean): ReadonlyArray<DataTableColumn<UserScopeView>> {
  const { timezone } = usePlantTimezone();
  const { shortDateTime } = useShortForms(timezone);
  const showsSites = useShowsSites();
  const whereOf = (scope: UserScopeView) => whereTextOf(scope, showsSites);
  const change = (scope: UserScopeView, stacked = false) => <ChangeCell scope={scope} userName={userName} canWrite={canWrite} stacked={stacked} />;
  if (!wide) {
    const cell = (scope: UserScopeView) => (
      <StackedCell
        testId="grant-stacked-row"
        lines={[
          { parts: [roleLabel(scope.role), whereOf(scope)], tone: 'strong' },
          {
            parts: [
              `Granted by ${granterOf(scope)}`,
              // the date stays whole; a long name may still wrap (UI review 60.5)
              <span key="on" className="whitespace-nowrap">
                {shortDateTime(scope.createdAt)}
              </span>,
            ],
            tone: 'muted',
          },
        ]}
        action={change(scope, true)}
      />
    );
    return [{ id: 'grant', header: 'Access', cell }];
  }
  return [
    { id: 'role', header: 'Role', cell: (scope) => roleLabel(scope.role) },
    { id: 'where', header: 'Where', cell: whereOf },
    { id: 'by', header: 'Granted by', cell: granterOf },
    { id: 'on', header: 'Granted on', cell: (scope) => shortDateTime(scope.createdAt), nowrap: true },
    { id: 'change', header: <span className="sr-only">Change</span>, headerLabel: 'Change', nowrap: true, cell: (scope) => change(scope) },
  ];
}

/**
 * The user's roles in this plant (persona gap "no scope-grant screen", page 60 ruling 14): the role its sign-in type
 * gives and the extra grants. One framed card; on a phone each grant stacks with its facts and Remove.
 */
export function UserAccessSection({ userId, userName, canWrite }: { userId: string; userName: string; canWrite: boolean }) {
  const scopes = useUserScopes(userId);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const columns = useColumns(userName, canWrite, wide);
  return (
    <Section
      framed
      title="Access in this plant"
      actions={canWrite ? <GrantScopeDialog userId={userId} userName={userName} /> : undefined}
      help={accessHelp(userName)}
      attributes={{ 'data-testid': 'user-access' }}
    >
      <DataTable
        caption={`Access of ${userName}`}
        columns={columns}
        rows={scopes.rows}
        getRowKey={(scope) => scope.id}
        pager={scopes.pager}
        status={scopes.status}
        density="compact"
        empty={{ title: 'No plant roles listed', text: 'No plant or unit roles are listed here. Organization or system roles may still provide access.' }}
      />
    </Section>
  );
}
