import { cn } from '@/lib/utils';

/**
 * The button around the app's one "?" (style reference §5; owner 14 Dec 2026): no border, fill or outline-button look,
 * a 16 px glyph whose hit area reaches 4 px past it (24 px) without changing the line it sits on. Hover turns the glyph
 * to the action colour; keyboard focus rings the glyph.
 */
export const HELP_TRIGGER_CLASS =
  'group relative inline-grid h-4 w-4 shrink-0 place-items-center rounded-full border-0 bg-transparent p-0 align-middle text-muted-foreground before:absolute before:-inset-1 before:rounded-full focus-visible:outline-none';

/** The glyph: a 16 px circle with a 1 px border-token ring and a regular-weight 12 px "?" (drawn by CSS, out of the label's text). */
export function HelpGlyph({ open = false }: { open?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid h-4 w-4 place-items-center rounded-full border border-border text-xs font-normal leading-none before:content-['?']",
        'group-hover:border-primary group-hover:text-primary group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-1 group-focus-visible:ring-offset-background',
        open && 'border-primary text-primary',
      )}
    />
  );
}
