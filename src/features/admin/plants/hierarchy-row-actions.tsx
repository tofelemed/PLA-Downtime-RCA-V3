import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { IconButton } from '@/features/ux-kit/icon-button';
import { ActionIcon } from '@/lib/icons';
import { PLANTS_PAGE } from './plants-page-path';

type Kind = 'organization' | 'plant';

/**
 * A trash the record's state blocks (UI review 44.1; the X9 pattern): it stays in place and focusable (`aria-disabled`),
 * its reason is the tooltip on hover and focus and the button's description, and a press does nothing.
 */
function BlockedDeleteButton({ name, kind, reason }: { name: string; kind: Kind; reason: string }) {
  const reasonId = useId();
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button type="button" variant="ghost" size="icon" aria-label={`Delete ${kind} ${name}`} aria-disabled="true" aria-describedby={reasonId} className="cursor-not-allowed opacity-50">
            <ActionIcon.delete aria-hidden="true" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
      <span id={reasonId} className="sr-only">
        {reason}
      </span>
    </TooltipProvider>
  );
}

export interface DeleteButtonProps {
  name: string;
  kind: Kind;
  /** why the record cannot be deleted now (the server's `deleteBlockedReason`): the trash is then disabled with it */
  blockedReason: string | null;
  onConfirm: () => Promise<unknown>;
}

/** The trash icon of a row and its confirmation with the delete rule; blocked with its reason when the record is not empty. */
export function DeleteButton({ name, kind, blockedReason, onConfirm }: DeleteButtonProps) {
  if (blockedReason) return <BlockedDeleteButton name={name} kind={kind} reason={blockedReason} />;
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

/** An organization row's "Add plant" with the add icon, named "Add plant to <organization>" (ruling 16, UI review 44.2). */
export function AddPlantLink({ organizationId, organizationName }: { organizationId: string; organizationName: string }) {
  return (
    <Button asChild variant="ghost" size="sm" className="whitespace-nowrap">
      <Link to={`${PLANTS_PAGE}/new?organizationId=${encodeURIComponent(organizationId)}`} aria-label={`Add plant to ${organizationName}`}>
        <ActionIcon.add aria-hidden="true" />
        Add plant
      </Link>
    </Button>
  );
}
