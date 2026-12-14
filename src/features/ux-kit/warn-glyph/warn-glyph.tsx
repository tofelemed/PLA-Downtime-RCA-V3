import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { StatusIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

export interface WarnGlyphProps {
  /**
   * the one line shown on hover and focus, and the glyph's accessible name; several notices of one card are one glyph
   * whose hover lists each on its own line (owner 13 Dec 2026: one "!" per card)
   */
  text: string | readonly string[];
  tone?: 'warning' | 'danger';
  testId?: string;
  /** opt-in: its gap when it follows inline text (a flex parent's gap needs none) */
  className?: string;
}

/**
 * The "!" (owner P01 D4, 12 Dec 2026): an amber triangle right after the label it concerns, no box and no row; hover or
 * focus shows one line. It stays on screen, so the warning is never hidden (SME C2). A 16 px icon with a 24 px hit area,
 * no box (owner 14 Dec 2026), 8 px after a "?".
 */
export function WarnGlyph({ text, tone = 'warning', testId = 'warn-glyph', className }: WarnGlyphProps) {
  const lines = typeof text === 'string' ? [text] : text;
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={lines.join(' ')}
            data-testid={testId}
            className={cn(
              'relative inline-grid h-4 w-4 shrink-0 cursor-help place-items-center rounded-full border-0 bg-transparent p-0 align-[-3px] before:absolute before:-inset-1 before:rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              tone === 'danger' ? 'text-status-danger-fg' : 'text-status-warning-fg',
              className,
            )}
          >
            <StatusIcon.warning className="h-4 w-4" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-[420px] space-y-0.5 text-xs">
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
