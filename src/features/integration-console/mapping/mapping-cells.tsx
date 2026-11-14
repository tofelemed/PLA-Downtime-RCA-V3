import { Link } from 'react-router-dom';
import type { SourceMappingView } from '@/api/v2/types/integration-mappings';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { mappingPath } from '../paths';

export function ValueLink({ rule }: { rule: SourceMappingView }) {
  return (
    <Link to={mappingPath(rule.id)} data-testid="source-mapping" data-match={rule.matchValue} className="break-all font-mono text-sm font-medium underline-offset-2 hover:underline">
      {rule.matchValue}
    </Link>
  );
}

/** A rule that applies to nothing: the unknown (neutral) tone (page 56 ruling 10). */
export function InactiveBadge() {
  return <StatusBadge tone="neutral">Inactive</StatusBadge>;
}
