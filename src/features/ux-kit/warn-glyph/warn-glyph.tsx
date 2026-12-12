import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { StatusIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

export interface WarnGlyphProps {
  /** the one line shown on hover and focus, and the glyph's accessible name */
  text: string;
  tone?: 'warning' | 'danger';
  testId?: string;
  /** opt-in: its gap when it follows inline text (a flex parent's gap needs none) */
  className?: string;
}

/**
 * The "!" (owner P01 D4, 12 Dec 2026): an amber triangle right after the label it concerns, no box and no row; hover or
 * focus shows one line. It stays on screen, so the warning is never hidden (SME C2). 32 px hit area, 8 px after a "?".
 */
export function WarnGlyph({ text, tone = 'warning', testId = 'warn-glyph', className }: WarnGlyphProps) {
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={text}
            data-testid={testId}
            className={cn(
              'relative inline-grid h-4 w-4 shrink-0 cursor-help place-items-center rounded-sm border-0 bg-transparent p-0 align-[-3px] before:absolute before:-inset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              tone === 'danger' ? 'text-status-danger-fg' : 'text-status-warning-fg',
              className,
            )}
          >
            <StatusIcon.warning className="h-[15px] w-[15px]" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-[420px] text-xs">{text}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
