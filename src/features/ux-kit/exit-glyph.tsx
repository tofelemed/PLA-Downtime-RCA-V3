import { UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

/**
 * The "↗" after a link that leaves the page (owner band pattern), drawn as the outlined icon: the text arrow fell back
 * to the Windows emoji font and rendered as a blue tile, the same in both themes (UI review X3, skill §13 rule 16).
 * Decorative: the link is named by its words. Put it inside the link, after the words.
 *
 * @example <Link to={to}>Reports &amp; exports<ExitGlyph /></Link>
 */
export function ExitGlyph({ className }: { className?: string }) {
  return <UiIcon.exit aria-hidden="true" data-exit-glyph="" className={cn('ms-1 inline-block h-3.5 w-3.5 shrink-0 align-[-0.125em]', className)} />;
}
