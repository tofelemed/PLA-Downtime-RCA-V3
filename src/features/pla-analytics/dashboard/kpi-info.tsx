import type { ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export interface KpiInfoProps {
  label: string;
  text: ReactNode;
}

/**
 * The toggletip of a KPI tile, card or section title: a small "?" in a thin ring (owner rule, 11 Nov 2026), named
 * "About <label>"; keyboard focus or hover shows what the figure means. The app's one explanation control.
 */
export function KpiInfo({ label, text }: KpiInfoProps) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" aria-label={`About ${label}`} className="inline-flex shrink-0 rounded-full text-muted-foreground hover:text-foreground">
            {/* the "?" is drawn by CSS: it stays out of the figure's text (copy, tests), the button carries the name */}
            <span aria-hidden="true" className="inline-grid h-3.5 w-3.5 place-items-center rounded-full border border-current text-[0.625rem] font-normal leading-none before:content-['?']" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs text-xs">{text}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
