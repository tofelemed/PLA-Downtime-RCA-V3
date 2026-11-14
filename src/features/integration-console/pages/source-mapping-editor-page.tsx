import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useConnections } from '@/api/v2/queries/integration-connections';
import { useCreateSourceMapping, useReplaceSourceMapping, useSourceMapping } from '@/api/v2/queries/integration-mappings';
import type { SourceMappingView } from '@/api/v2/types/integration-mappings';
import { Button } from '@/components/ui/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useAssetNames, useUnitNames } from '@/features/ux-kit/labels';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { ConsoleRefusal } from '../components/console-refusal';
import { IntegrationCard } from '../components/integration-card';
import { ObjectReadBand } from '../components/object-read-band';
import { useBackTarget } from '../hooks/use-back-target';
import { MAPPING_RULE_HELP, MAPPING_TEST_HELP } from '../mapping/mapping-help';
import { targetOf } from '../mapping/mapping-columns';
import { MappingFormFields } from '../mapping/mapping-form-fields';
import { MappingTest } from '../mapping/mapping-test';
import { emptyMappingForm, mappingBody, mappingFormErrors, mappingFormOf, type MappingForm, type MappingFormErrors } from '../model/mapping-form';
import { consolePath } from '../paths';

function MappingEditor({ rule, back }: { rule: SourceMappingView | null; back: string }) {
  const navigate = useNavigate();
  const { timezone } = usePlantTimezone();
  const { canWriteIntegration } = useCapabilities();
  const connections = useConnections(true);
  const [initial] = useState<MappingForm>(() => (rule ? mappingFormOf(rule) : emptyMappingForm()));
  const [form, setForm] = useState<MappingForm>(initial);
  const [errors, setErrors] = useState<MappingFormErrors>({});
  const create = useCreateSourceMapping();
  const replace = useReplaceSourceMapping();
  const [saved, setSaved] = useState(false);
  const { confirmLeave } = useUnsavedChangesGuard(hasUnsavedChanges(form, initial, [!canWriteIntegration, create.isPending, replace.isPending, saved]));
  const save = async () => {
    const problems = mappingFormErrors(form);
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;
    const type = connections.items.find((connection) => connection.id === form.connectionId)?.sourceType ?? null;
    const body = mappingBody(form, type);
    const done = rule ? await replace.submit({ mapping: rule, body }).catch(() => null) : await create.submit(body).catch(() => null);
    if (!done) return;
    setSaved(true);
    navigate(back);
  };
  const cancel = async () => {
    if (await confirmLeave()) navigate(back);
  };
  return (
    <div className="space-y-4" data-testid="mapping-editor-page">
      <IntegrationCard title="Rule" help={MAPPING_RULE_HELP}>
        {rule?.legacyMappingId && <p className="text-sm text-muted-foreground">This rule came from the former hierarchy mapping screen. Saving it here makes it a regular rule of this list.</p>}
        <fieldset disabled={!canWriteIntegration} className="space-y-4">
          <MappingFormFields form={form} errors={errors} connections={connections.items} timezone={timezone} onChange={(patch) => setForm((current) => ({ ...current, ...patch }))} />
        </fieldset>
        <ConsoleRefusal error={create.error ?? replace.error} />
        {canWriteIntegration && (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void save()} disabled={create.isPending || replace.isPending} data-testid="mapping-save-rule">
              {rule ? 'Save as next version' : 'Create rule'}
            </Button>
            <Button variant="outline" onClick={() => void cancel()}>
              Cancel
            </Button>
          </div>
        )}
      </IntegrationCard>
      <IntegrationCard title="Test resolution" collapsible help={MAPPING_TEST_HELP}>
        <MappingTest connectionId={form.connectionId} initial={form.matchKind === 'pattern' ? '' : form.matchValue} />
      </IntegrationCard>
    </div>
  );
}

function RuleBand({ rule, back }: { rule: SourceMappingView; back: string }) {
  const units = useUnitNames();
  const assets = useAssetNames();
  const targetName = (mapping: SourceMappingView) => (mapping.targetType === 'unit' ? units.nameOf(mapping.targetId) : assets.nameOf(mapping.targetId));
  return <ObjectReadBand label="Mapping rule" object={`${rule.matchValue} → ${targetOf(rule, { targetName })}`} facts={`Version ${rule.version}`} exit={{ to: back, label: 'Source mappings' }} testId="mapping-band" />;
}

/**
 * `/connectivity/mappings/new` and `/connectivity/mappings/:mappingId` (page 56 rulings 1, 19–21, 25): the eyebrow and
 * title, on an existing rule a read-only band naming it with "Source mappings ↗", the form in titled parts and the
 * "Test resolution" card. Cancel returns to the list as left.
 */
export function SourceMappingEditorPage() {
  const { mappingId } = useParams();
  const query = useSourceMapping(mappingId ?? null);
  const back = useBackTarget(consolePath('mappings'));
  return (
    <Page>
      <PageHeader eyebrow="Integration" title={mappingId ? 'Mapping rule' : 'New mapping rule'} breadcrumbs={false} />
      <div className="space-y-4">
        {query.data && <RuleBand rule={query.data} back={back} />}
        {mappingId ? (
          <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
            {query.data && <MappingEditor key={`${query.data.id}-${query.data.rowVersion}`} rule={query.data} back={back} />}
          </DataState>
        ) : (
          <MappingEditor rule={null} back={back} />
        )}
      </div>
    </Page>
  );
}
