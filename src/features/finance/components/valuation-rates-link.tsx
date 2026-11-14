import { Link } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

/**
 * QA L22, page 55 Ask 55.4: valuation rates (margins, costs, price differences) stay versions of each production
 * profile, so Valuation links to them at the end of its tab row (a flat link with the exit glyph); users who cannot
 * open Profiles & rates get no link.
 */
export function ValuationRatesLink() {
  const { canViewAnalysis } = useCapabilities();
  if (!canViewAnalysis) return null;
  return (
    <Link to="/setup/profiles" title="Margins, costs and price differences are kept on each production profile" className="whitespace-nowrap text-sm font-medium text-primary hover:underline" data-testid="valuation-rates-link">
      Profile valuation rates
      <ExitGlyph />
    </Link>
  );
}
