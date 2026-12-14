import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { HELP_TRIGGER_CLASS, HelpGlyph } from './help-glyph';
import { shownEyebrow, type CardHelpContent, type HelpSection } from './help-content';
import { ControlPlaceProvider } from '../controls/control-place';

export interface CardHelpProps {
  /** the card's visible title: names the button and, without a content title, the popover */
  cardTitle: string;
  content: CardHelpContent;
  /** opt-in: where the "?" sits (e.g. its gap after the title) */
  className?: string;
}

function Section({ section }: { section: HelpSection }) {
  return (
    <section className="space-y-1">
      <h3 className="text-xs font-semibold text-muted-foreground">{section.heading}</h3>
      {section.text && <p className="text-[13px] leading-snug">{section.text}</p>}
      {section.lines && section.lines.length > 0 && (
        <div className="grid gap-1 rounded-md bg-surface-raised px-2 py-1.5 font-mono text-xs leading-relaxed tabular-nums">
          {section.lines.map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </div>
      )}
      {section.terms && section.terms.length > 0 && (
        <dl className="grid gap-x-3 gap-y-1 text-xs sm:grid-cols-[minmax(6rem,max-content)_minmax(0,1fr)]">
          {section.terms.map(({ term, text }) => (
            <div key={term} className="contents">
              <dt className="font-semibold">{term}</dt>
              <dd className="text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

/**
 * The "?" of one card (owner P01 D4, 12 Dec 2026, superseding D10's dialog): a plain ring right after the card's
 * title that opens a small popover beside it with the formula and only what is hard to know. Escape or a click
 * elsewhere closes it; no Close button.
 */
export function CardHelp({ cardTitle, content, className }: CardHelpProps) {
  const [open, setOpen] = useState(false);
  if (content.sections.length === 0) return null;
  const title = content.title ?? `About ${cardTitle}`;
  const eyebrow = shownEyebrow(content, cardTitle);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={cn(HELP_TRIGGER_CLASS, className)} aria-label={`About this card: ${cardTitle}`} aria-haspopup="dialog" title="About this card">
          <HelpGlyph open={open} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        role="dialog"
        aria-label={title}
        align="start"
        sideOffset={8}
        collisionPadding={8}
        className="w-[340px] max-w-[calc(100vw-16px)] rounded-xl px-4 py-3.5"
      >
        <ControlPlaceProvider place={null}>
          {eyebrow && <p className="text-xs text-muted-foreground">{eyebrow}</p>}
          <h2 className="text-[13px] font-semibold">{title}</h2>
          <div className="mt-2 max-h-[60vh] space-y-2.5 overflow-y-auto" data-testid="card-help-body">
            {content.sections.map((section) => (
              <Section key={section.heading} section={section} />
            ))}
          </div>
        </ControlPlaceProvider>
      </PopoverContent>
    </Popover>
  );
}
