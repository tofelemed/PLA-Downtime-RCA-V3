import { cn } from '@/lib/utils';

/**
 * The button around the app's one "?" (style reference §5): no border, fill or outline-button look, a 40 px hit area
 * whose negative margins leave a 16 px footprint so the label's line height does not change. Hover turns the glyph to
 * the action colour; keyboard focus rings the glyph.
 */
export const HELP_TRIGGER_CLASS =
  'group -m-3 inline-grid h-10 w-10 shrink-0 place-items-center rounded-full border-0 bg-transparent p-0 align-middle text-muted-foreground focus-visible:outline-none';

/** The glyph: a 14 px circle with a 1 px border-token ring and a regular-weight 12 px "?" (drawn by CSS, out of the label's text). */
export function HelpGlyph({ open = false }: { open?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid h-3.5 w-3.5 place-items-center rounded-full border border-border text-xs font-normal leading-none before:content-['?']",
        'group-hover:border-primary group-hover:text-primary group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-1 group-focus-visible:ring-offset-background',
        open && 'border-primary text-primary',
      )}
    />
  );
}
