import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { HELP_TRIGGER_CLASS, HelpGlyph } from './help-glyph';
import { shownEyebrow, type CardHelpContent, type HelpSection } from './help-content';

export interface CardHelpProps {
  /** the card's visible title: names the button and, without a content title, the dialog */
  cardTitle: string;
  content: CardHelpContent;
  /** opt-in: where the "?" sits (e.g. its gap after the title) */
  className?: string;
}

function Section({ section }: { section: HelpSection }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{section.heading}</h3>
      {section.text && <p className="text-sm leading-relaxed">{section.text}</p>}
      {section.lines && section.lines.length > 0 && (
        <div className="grid gap-1.5 rounded-md bg-surface-raised px-3 py-2.5 text-sm tabular-nums">
          {section.lines.map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </div>
      )}
      {section.terms && section.terms.length > 0 && (
        <dl className="grid overflow-hidden rounded-md border text-sm sm:grid-cols-[12.5rem_minmax(0,1fr)]">
          {section.terms.map(({ term, text }) => (
            <div key={term} className="contents">
              <dt className="border-b bg-surface-raised px-3 pt-2 font-semibold sm:py-2">{term}</dt>
              <dd className="border-b px-3 pb-2 pt-1 leading-snug text-muted-foreground sm:py-2">{text}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

/**
 * The help of one card (owner D10, 12 Nov 2026; glyph and place owner 9 Dec 2026): one plain "?" ring right after the
 * card's title instead of a "?" on every tile, row or column. It opens a dialog with all of the card's help — what it
 * shows, how its figures fit together, each figure's meaning, the data basis and the missing-data rules.
 */
export function CardHelp({ cardTitle, content, className }: CardHelpProps) {
  const [open, setOpen] = useState(false);
  if (content.sections.length === 0) return null;
  const title = content.title ?? `About ${cardTitle}`;
  const eyebrow = shownEyebrow(content, cardTitle);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button type="button" className={cn(HELP_TRIGGER_CLASS, className)} aria-label={`About this card: ${cardTitle}`} aria-haspopup="dialog" title="About this card" onClick={() => setOpen(true)}>
        <HelpGlyph open={open} />
      </button>
      {/* the body scrolls; the title and Close stay in view (UI review X7 a) */}
      <DialogContent className="flex max-h-[calc(100vh-2rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        <div className="shrink-0 border-b px-5 py-4 pr-12">
          {eyebrow && <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{eyebrow}</p>}
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          <DialogDescription className="sr-only">What this card shows and what each figure means.</DialogDescription>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4" data-testid="card-help-body">
          {content.sections.map((section) => (
            <Section key={section.heading} section={section} />
          ))}
        </div>
        <div className="flex shrink-0 justify-end border-t px-5 py-3">
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
