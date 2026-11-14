import { Link } from 'react-router-dom';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

export interface CardLinkProps {
  to: string;
  /** the page it opens, by name ("Event Hub", never "Details") */
  label: string;
  testId?: string;
}

/** A card's link to another page (page 39 ruling 7): a flat link named by its page, with the shared exit glyph. */
export function CardLink({ to, label, testId }: CardLinkProps) {
  return (
    <Link to={to} data-testid={testId} className="text-sm font-medium text-primary hover:underline">
      {label}
      <ExitGlyph />
    </Link>
  );
}
