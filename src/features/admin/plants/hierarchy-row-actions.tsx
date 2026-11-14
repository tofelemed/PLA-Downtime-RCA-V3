import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { IconButton } from '@/features/ux-kit/icon-button';
import { ActionIcon } from '@/lib/icons';
import { PLANTS_PAGE } from './plants-page-path';

type Kind = 'organization' | 'plant';

/** The trash icon of a row and its confirmation with the delete rule (unchanged). */
export function DeleteButton({ name, kind, onConfirm }: { name: string; kind: Kind; onConfirm: () => Promise<unknown> }) {
  return (
    <ConfirmDialog
      trigger={<IconButton icon={ActionIcon.delete} label={`Delete ${kind} ${name}`} />}
      title={`Delete ${kind} ${name}?`}
      description={kind === 'plant' ? 'Only an empty plant (no units, no users) can be deleted. This cannot be undone.' : 'Only an organization without plants can be deleted. This cannot be undone.'}
      confirmLabel={`Delete ${kind}`}
      destructive
      onConfirm={onConfirm}
    />
  );
}

/** "Edit" (ghost, named "Edit <kind> <name>") to the record's edit page. */
export function EditLink({ kind, id, name }: { kind: Kind; id: string; name: string }) {
  const path = kind === 'plant' ? `${PLANTS_PAGE}/${encodeURIComponent(id)}/edit` : `${PLANTS_PAGE}/organizations/${encodeURIComponent(id)}/edit`;
  return (
    <Button asChild variant="ghost" size="sm" className="whitespace-nowrap">
      <Link to={path} aria-label={`Edit ${kind} ${name}`}>
        <ActionIcon.edit aria-hidden="true" />
        Edit
      </Link>
    </Button>
  );
}

/** An organization row's "Add plant": the new plant form with this organization chosen (ruling 16). */
export function AddPlantLink({ organizationId }: { organizationId: string }) {
  return (
    <Button asChild variant="ghost" size="sm" className="whitespace-nowrap">
      <Link to={`${PLANTS_PAGE}/new?organizationId=${encodeURIComponent(organizationId)}`}>Add plant</Link>
    </Button>
  );
}
