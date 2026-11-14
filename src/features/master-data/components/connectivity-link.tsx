import { Link } from 'react-router-dom';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

/**
 * "Connectivity ↗": flat, with the exit glyph, named as the menu names the page (page 46 ruling 10; it replaces "Open
 * integration console"). Show it only to roles that reach the page (`canReachIntegration`).
 */
export function ConnectivityLink() {
  return (
    <Link to="/connectivity" className="text-sm font-medium text-primary hover:underline">
      Connectivity
      <ExitGlyph />
    </Link>
  );
}
