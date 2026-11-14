import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** A report row's name as the link to its record or list (page 40 ruling 15), in the look of the PLA tables' row links. */
export function RowLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="font-medium text-primary underline underline-offset-4">
      {children}
    </Link>
  );
}
