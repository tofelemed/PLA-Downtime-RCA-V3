import type { ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { HELP_TRIGGER_CLASS, HelpGlyph } from '@/features/ux-kit/card-help';

export interface KpiInfoProps {
  label: string;
  text: ReactNode;
}

/**
 * The toggletip of a KPI tile, card or section title: the app's one "?" ring (style reference §5), named
 * "About <label>"; keyboard focus or hover shows what the figure means.
 */
export function KpiInfo({ label, text }: KpiInfoProps) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" aria-label={`About ${label}`} className={HELP_TRIGGER_CLASS}>
            <HelpGlyph />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs text-xs">{text}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
