import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { StatusIcon } from '@/lib/icons';

export interface NoticesGlyphProps {
  /** each notice, one short line in the hover; nothing is drawn when there is none */
  lines: readonly string[];
  testId?: string;
}

/**
 * ONE "!" for a card with several notices (owner 13 Dec 2026, round 2: "remove multiple !"): the `WarnGlyph` look — an
 * amber 16 px triangle with a 24 px hit area, no box, no row (owner 14 Dec 2026) — whose hover or focus lists each
 * notice on its own line. Its accessible name reads them all, so no warning is hidden (SME C2).
 */
export function NoticesGlyph({ lines, testId = 'card-notices' }: NoticesGlyphProps) {
  if (lines.length === 0) return null;
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={lines.join(' ')}
            data-testid={testId}
            className="relative inline-grid h-4 w-4 shrink-0 cursor-help place-items-center rounded-full border-0 bg-transparent p-0 align-[-3px] text-status-warning-fg before:absolute before:-inset-1 before:rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <StatusIcon.warning className="h-4 w-4" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-[420px] text-xs">
          <ul className="space-y-1">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
