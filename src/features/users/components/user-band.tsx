import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAssignableUsers } from '@/api/v2/queries/administration-users';
import type { UserView } from '@/api/v2/types/administration';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { withReturnTo } from '@/features/ux-kit/page-layout/return-to';
import { FromPlantBadge } from './from-plant-badge';
import { UserStatusBadge } from './user-status-badge';

export interface UserBandProps {
  user: UserView;
  /** the list address the page returns to (`?back=`), else `/users` */
  back: string;
  /** whether the page was opened with a `back` address, so a chosen user keeps it */
  hasBack: boolean;
}

/** The band's main exit: outlined, with ↗ (owner band pattern). */
const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';

/** The plant's active members by name, the shown user kept even when deactivated. */
function useUserOptions(user: UserView) {
  const members = useAssignableUsers();
  return useMemo(() => {
    const options = (members.data?.items ?? []).map((member) => ({ value: member.id, label: member.name }));
    return options.some((option) => option.value === user.id) ? options : [{ value: user.id, label: user.name }, ...options];
  }, [members.data, user.id, user.name]);
}

/**
 * The user page's object band (page 60 ruling 11): the user search first (choosing one opens that page and keeps the
 * list address), the status and home-plant badges, and "User management ↗" at the far end.
 */
export function UserBand({ user, back, hasBack }: UserBandProps) {
  const navigate = useNavigate();
  const options = useUserOptions(user);
  const open = ([id]: string[]) => {
    if (!id || id === user.id) return;
    navigate(hasBack ? withReturnTo(`/users/${id}`, back) : `/users/${id}`);
  };
  const exit = (
    <Link to={back} className={MAIN_EXIT}>
      User management
      <ExitGlyph />
    </Link>
  );
  return (
    <PageBand label="User" end={exit} testId="user-band">
      <ObjectSearchSelect mode="single" label="Choose a user" allLabel="Choose a user" selectedLabel={user.name} options={options} selected={[user.id]} onChange={open} widthClass="sm:w-64" />
      <div className="flex min-h-9 flex-wrap items-center gap-2">
        <UserStatusBadge isActive={user.isActive} />
        <FromPlantBadge user={user} />
      </div>
    </PageBand>
  );
}
