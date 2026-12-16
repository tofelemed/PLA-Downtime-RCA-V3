import { Link } from 'react-router-dom';
import { Button, type ButtonProps } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { startRcaHref, type StartRcaContext } from '../model/start-rca';

export interface StartRcaLinkProps {
  context: StartRcaContext;
  /** accessible name; the visible text stays short */
  label?: string;
  /** in a table row: a flat link in link tone instead of the outlined button, same action and name (UI review 3.4) */
  flat?: boolean;
  /** opt-in: the button's size by its place (`xs` = a table-row button, owner 14 Dec 2026); default `sm` as before */
  size?: ButtonProps['size'];
  /** opt-in: the visible text of the button (e.g. "Investigate" in a table that must fit its card); `label` stays the name */
  text?: string;
}

/**
 * The "Start investigation" action (glossary: an RCA case is an investigation) next to a loss line, loss
 * event, Pareto reason or bad actor. Shown only to RCA writers; the click does not reach a surrounding
 * clickable row.
 */
export function StartRcaLink({ context, label = 'Start investigation', flat = false, size = 'sm', text = 'Start investigation' }: StartRcaLinkProps) {
  const { canWriteRca } = useCapabilities();
  if (!canWriteRca) return null;
  if (flat) {
    return (
      <Link to={startRcaHref(context)} aria-label={label} data-testid="start-rca" className="whitespace-nowrap text-sm font-medium text-action-primary underline-offset-2 hover:underline" onClick={(e) => e.stopPropagation()}>
        Start investigation
      </Link>
    );
  }
  return (
    <Button asChild variant="secondary" size={size}>
      <Link to={startRcaHref(context)} aria-label={label} data-testid="start-rca" onClick={(e) => e.stopPropagation()}>
        {text}
      </Link>
    </Button>
  );
}
