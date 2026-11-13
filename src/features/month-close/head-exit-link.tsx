import { Link } from 'react-router-dom';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

/** A flat link in a My work card's head that opens another page, with the exit glyph (page 36 rulings 13, 16, 20). */
export function HeadExitLink({ to, label }: { to: string; label: string }) {
  return (
    <Link className="text-sm font-medium text-primary hover:underline" to={to}>
      {label}
      <ExitGlyph />
    </Link>
  );
}
