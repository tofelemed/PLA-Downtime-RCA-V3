import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { IconButton } from '@/features/ux-kit/icon-button';
import { ActionIcon, EntityIcon } from '@/lib/icons';
import type { PlantRoleSummary } from './plant-role-summary';
import { UserDetails } from './user-details';

export interface AccountPopoverProps {
  name: string;
  roles: PlantRoleSummary;
  readOnly: boolean;
  /** below 640 px the header has no room for its own Sign out button: it moves in here */
  onSignOut?: () => void;
}

/**
 * Below 1024 px the user icon is a button, "Account: <name>", that opens the name, the plant roles and the Read-only
 * badge (and Sign out below 640 px), so touch and keyboard users can see who is signed in (UI review 0.1).
 */
export function AccountPopover({ name, roles, readOnly, onSignOut }: AccountPopoverProps) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <IconButton icon={EntityIcon.user} label={`Account: ${name}`} className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 space-y-3 p-3" data-testid="account-popover">
        <UserDetails name={name} roles={roles} readOnly={readOnly} fullRoles />
        {onSignOut && (
          <Button type="button" variant="outline" size="sm" className="w-full justify-start gap-2" onClick={onSignOut}>
            <ActionIcon.signOut aria-hidden="true" className="h-4 w-4" />
            Sign out
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
