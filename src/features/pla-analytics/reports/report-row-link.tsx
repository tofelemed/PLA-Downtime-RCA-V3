import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

/** A report row's name as the link to its record or list (page 40 ruling 15), in the look of the PLA tables' row links. */
export function RowLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={cn(LINK_CLASS, 'font-medium')}>
      {children}
    </Link>
  );
}
