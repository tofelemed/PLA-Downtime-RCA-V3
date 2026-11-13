import { useLocation } from 'react-router-dom';
import { PageFootStrip } from '@/features/ux-kit/band';
import { nextReliabilityPage } from './reliability-pages';

/**
 * The foot strip of the Asset reliability analysis pages (rulings S12, 21.15): the page's scope once (none while it
 * loads) and "Next: <tab> →" in tab order; Cause portfolio, the last tab, has no Next.
 */
export function ReliabilityFootStrip({ scope }: { scope?: string }) {
  const { pathname } = useLocation();
  const next = nextReliabilityPage(pathname);
  return <PageFootStrip testId="reliability-foot-strip" summary={scope} next={next ? { to: next.path, label: next.label } : undefined} />;
}
