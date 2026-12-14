import { useState } from 'react';
import { Link } from 'react-router-dom';
import { withReturnTo } from '@/features/ux-kit/page-layout';
import { Button } from '@/features/ux-kit/controls/button';
import { useV2InfiniteList, flattenPages } from '@/api/v2/queries/use-v2-list';
import { EntityIcon } from '@/lib/icons';
import type { MasterAssetView, MasterUnitView } from '../api/master-data-types';
import { useMayOpenSection } from '../hooks/use-may-open-section';
import { HierarchyNode } from './hierarchy-node';
import { HIERARCHY_PATH, statusIndentOf, UNITS_PATH } from './record-label';
import { TreeError } from './tree-error';

const PAGE = 50;
const STATUS_CLASS = 'py-1 text-[13px] text-muted-foreground';

function UnitAssets({ unitId, level }: { unitId: string; level: number }) {
  const assets = useV2InfiniteList<MasterAssetView>({
    resource: 'assets',
    path: '/assets',
    query: { unitIds: unitId, status: 'active', sort: 'code', limit: PAGE },
    key: { filters: { kind: '/assets', tree: unitId } },
  });
  const rows = flattenPages(assets.data?.pages);
  const indent = statusIndentOf(level);
  if (assets.isLoading) return <li className={STATUS_CLASS} style={{ paddingInlineStart: indent }}>Loading assets…</li>;
  if (assets.isError) {
    return (
      <li>
        <TreeError text="The assets could not be loaded." onRetry={() => void assets.refetch()} indent={indent} />
      </li>
    );
  }
  if (rows.length === 0) return <li className={STATUS_CLASS} style={{ paddingInlineStart: indent }}>No active assets</li>;
  return (
    <>
      {rows.map((asset) => (
        <HierarchyNode
          key={asset.id}
          level={level}
          icon={EntityIcon.asset}
          kind="Asset"
          label={asset.name}
          code={asset.code}
          to={withReturnTo(`/master-data/assets/${asset.id}`, HIERARCHY_PATH)}
          linkLabel={`Open asset ${asset.name}`}
          expandable={false}
          expanded={false}
          onToggle={() => undefined}
        />
      ))}
      {assets.hasNextPage && (
        <li className="py-1" style={{ paddingInlineStart: indent }}>
          <Button size="sm" variant="secondary" disabled={assets.isFetchingNextPage} onClick={() => void assets.fetchNextPage()}>
            Show more assets
          </Button>
        </li>
      )}
    </>
  );
}

/**
 * A unit of the acting plant (page 48 ruling 5): its row opens the unit, returning here, for readers who may open unit
 * pages, and its name reads as text with its kind otherwise (UI review 48.3); "Add asset" for writers; its assets load
 * when it is expanded (pages of 50, "Show more").
 */
export function UnitNode({ unit, level, canWrite }: { unit: MasterUnitView; level: number; canWrite: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const mayOpenUnits = useMayOpenSection(UNITS_PATH);
  const actions = canWrite ? (
    <Button size="sm" variant="secondary" asChild>
      <Link to={withReturnTo(`/master-data/assets/new?unitId=${unit.id}`, HIERARCHY_PATH)} aria-label={`Add asset to ${unit.name}`}>
        Add asset
      </Link>
    </Button>
  ) : undefined;
  return (
    <HierarchyNode
      level={level}
      icon={EntityIcon.unit}
      kind="Unit"
      label={unit.name}
      code={unit.code}
      to={mayOpenUnits ? withReturnTo(`${UNITS_PATH}/${unit.id}`, HIERARCHY_PATH) : undefined}
      linkLabel={mayOpenUnits ? `Open unit ${unit.name}` : undefined}
      expandable
      expanded={expanded}
      onToggle={() => setExpanded((open) => !open)}
      actions={actions}
    >
      {expanded && <UnitAssets unitId={unit.id} level={level + 1} />}
    </HierarchyNode>
  );
}
