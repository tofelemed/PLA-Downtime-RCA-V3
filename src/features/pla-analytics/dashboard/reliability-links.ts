import { useCapabilities } from '@/features/auth/use-capabilities';
import type { CardLinkProps } from './card-link';
import { RCA_LIST_LINKS } from './dashboard-links';

/** Head links of Asset reliability (page 39 ruling 7): the cause portfolio (analysts) and RCA analysis (operations roles). */
export function useReliabilityLinks(): CardLinkProps[] {
  const { canViewOperations, canViewAnalysis } = useCapabilities();
  const links: CardLinkProps[] = [];
  if (canViewAnalysis) links.push({ to: '/reliability/portfolio', label: 'Cause portfolio', testId: 'dashboard-rca-portfolio' });
  if (canViewOperations) links.push({ to: RCA_LIST_LINKS.all, label: 'RCA analysis', testId: 'dashboard-rca-investigations' });
  return links;
}
