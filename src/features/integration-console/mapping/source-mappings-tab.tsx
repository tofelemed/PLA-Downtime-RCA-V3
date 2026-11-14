import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useConnections } from '@/api/v2/queries/integration-connections';
import { useSourceMappingsPage } from '@/api/v2/queries/integration-mappings';
import type { SourceMappingView } from '@/api/v2/types/integration-mappings';
import { Button } from '@/components/ui/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Toggle as BandSwitch } from '@/features/tasks/components/tasks-filter-bar';
import { PageBand } from '@/features/ux-kit/band';
import { DataTable } from '@/features/ux-kit/data-table';
import { labelOf, MATCH_KIND_LABELS, useAssetNames, useUnitNames } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { EmptyNextStep } from '../components/empty-next-step';
import { IntegrationCard } from '../components/integration-card';
import { NativeSelect } from '../components/native-select';
import { MAPPINGS_HELP } from '../console/console-help';
import { useUrlParam } from '../hooks/use-url-param';
import { NEW_MAPPING_PATH } from '../paths';
import { mappingColumns } from './mapping-columns';

const INACTIVE = ['no', 'yes'] as const;
const KINDS = ['any', 'exact_id', 'exact_path', 'pattern', 'af_binding'] as const;
type KindFilter = (typeof KINDS)[number];
const KIND_OPTIONS = KINDS.filter((kind) => kind !== 'any').map((kind) => ({ value: kind, label: labelOf(MATCH_KIND_LABELS, kind) }));

const summaryOf = (kind: KindFilter, inactive: boolean) => [kind === 'any' ? 'All match kinds' : labelOf(MATCH_KIND_LABELS, kind), inactive ? 'Show inactive' : 'Active only'].join(' · ');

function NewMapping() {
  const { canWriteIntegration } = useCapabilities();
  if (!canWriteIntegration) return null;
  return (
    <Button asChild>
      <Link to={NEW_MAPPING_PATH} data-testid="new-mapping">
        <ActionIcon.add className="mr-1 h-4 w-4" aria-hidden="true" /> New mapping
      </Link>
    </Button>
  );
}

function useMappingColumns(wide: boolean) {
  const units = useUnitNames();
  const assets = useAssetNames();
  const connections = useConnections(true);
  return useMemo(() => {
    const targetName = (rule: SourceMappingView) => (rule.targetType === 'unit' ? units.nameOf(rule.targetId) : assets.nameOf(rule.targetId));
    const connectionName = (id: string | null) => (id ? connections.items.find((connection) => connection.id === id)?.displayName ?? 'Unknown connection' : 'Every connection');
    return mappingColumns({ wide, targetName, connectionName });
  }, [wide, units, assets, connections.items]);
}

/**
 * Source → plant rules of the tenant (ING03; page 56 rulings 3, 4, 6): the band with the match kind and "Show inactive",
 * then the rules in pages of 20. A rule opens its editor; "New mapping" is the card's one primary.
 */
export function SourceMappingsTab() {
  const [inactive, setInactive] = useUrlParam('inactive', INACTIVE, 'no');
  const [kind, setKind] = useUrlParam('kind', KINDS, 'any');
  const filtered = kind !== 'any' || inactive === 'yes';
  const list = useSourceMappingsPage(inactive === 'yes', kind === 'any' ? undefined : kind);
  const columns = useMappingColumns(useMediaQuery('(min-width: 640px)', true));
  return (
    <>
      <PageBand label="Source mappings scope" summary={summaryOf(kind, inactive === 'yes')} testId="mappings-band">
        <div className="w-full sm:w-44">
          <NativeSelect id="mappings-kind" ariaLabel="Match" value={kind === 'any' ? '' : kind} placeholder="All match kinds" options={KIND_OPTIONS} onChange={(next) => setKind((next || 'any') as KindFilter)} />
        </div>
        <BandSwitch id="mappings-inactive" label="Show inactive" checked={inactive === 'yes'} onChange={(on) => setInactive(on ? 'yes' : 'no')} />
      </PageBand>
      <IntegrationCard title="Source mappings" help={MAPPINGS_HELP} actions={<NewMapping />} testId="source-mappings">
        <DataTable
          caption="Source mappings"
          columns={columns}
          rows={list.rows}
          getRowKey={(rule) => rule.id}
          pager={list.pager}
          status={list.status}
          empty={{ title: 'No mapping rules', text: 'No mapping rules', action: <EmptyNextStep text={filtered ? 'No mapping rules match these filters.' : 'Bind a source from the quarantine, or add one with New mapping.'} /> }}
        />
      </IntegrationCard>
    </>
  );
}
