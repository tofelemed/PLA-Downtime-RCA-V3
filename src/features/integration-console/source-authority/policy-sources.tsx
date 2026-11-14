import type { SourceAuthorityPolicyView, SourceHierarchyEntry } from '@/api/v2/types/source-authority';
import { DurationText } from '@/features/ux-kit/duration-text';
import { classLabel, conditionsText, sourceLabel } from './source-words';

function CrossBoundaryFacts({ entry }: { entry: SourceHierarchyEntry }) {
  const adjustment = entry.boundaryAdjustment;
  if (!adjustment) return null;
  return (
    <span className="block text-xs text-muted-foreground">
      {entry.boundary ? `at ${entry.boundary} · ` : ''}lag <DurationText seconds={adjustment.lagSeconds} /> · {adjustment.inventoryChangeAccounted ? 'stock change accounted' : 'stock change not accounted'}
      {adjustment.evidenceRef ? ` · evidence ${adjustment.evidenceRef}` : ''}
    </span>
  );
}

function RankedSource({ entry }: { entry: SourceHierarchyEntry }) {
  const label = classLabel(entry.sourceClass);
  return (
    <li>
      {sourceLabel(entry.source)}
      {entry.signalSourceKey && (
        <>
          {' · '}
          <code className="font-mono text-xs">{entry.signalSourceKey}</code>
        </>
      )}
      {label && <span className="text-muted-foreground">{` — ${label}`}</span>}
      <CrossBoundaryFacts entry={entry} />
    </li>
  );
}

/**
 * The ranked sources of a version (page 58 rulings 9, 10): source labels, signal keys in mono, the editor's class labels
 * and any cross-boundary adjustment; then "Boundary: … · A lower rank stands in when the better one is …". A version
 * without a hierarchy reads its primary and its fallback with the fallback's conditions.
 */
export function PolicySources({ policy }: { policy: SourceAuthorityPolicyView }) {
  const hierarchy = policy.measurementHierarchy;
  const entries = [...(hierarchy?.entries ?? [])].sort((a, b) => a.rank - b.rank);
  if (!hierarchy || entries.length === 0) {
    const fallback = policy.fallback;
    return (
      <p data-testid="authority-sources">
        {`Primary ${sourceLabel(policy.primarySource)}`}
        {fallback && `, fallback ${sourceLabel(fallback.source)}${fallback.conditions.length > 0 ? ` (when the primary is ${conditionsText(fallback.conditions)})` : ''}`}
      </p>
    );
  }
  return (
    <div className="space-y-1">
      <ol className="list-decimal space-y-0.5 pl-5" data-testid="authority-sources">
        {entries.map((entry) => (
          <RankedSource key={entry.rank} entry={entry} />
        ))}
      </ol>
      <p className="text-muted-foreground" data-testid="authority-boundary-line">
        {`Boundary: ${hierarchy.boundary}`}
        {hierarchy.conditions.length > 0 && ` · A lower rank stands in when the better one is ${conditionsText(hierarchy.conditions)}`}
      </p>
    </div>
  );
}
