import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { AddDialog, useAddDialog } from '@/features/ux-kit/add-dialog';
import { Section } from '@/features/ux-kit/page-layout';
import { ActionIcon } from '@/lib/icons';
import { effectHelp, mappingsHelp } from '../model/codes-help';
import { MappingPreview } from './mapping-preview';
import { MappingRuleForm } from './mapping-rule-form';
import { MappingRulesTable } from './mapping-rules-table';

/**
 * Default mappings of a reason code (spec §3.2, page 50 ruling 21): the framed "Default mappings" card with "Add mapping"
 * in its head (writers, active codes) and its one help; the dialog has no ⓘ (the sentence is in the help). The framed
 * "Effect on the last 30 days" card is open, its count opening the events.
 */
export function CodeMappingsTab({ reasonId, active }: { reasonId: string; active: boolean }) {
  const { canWriteCodes } = useCapabilities();
  const add = useAddDialog();
  const canAdd = canWriteCodes && active;
  const addButton = canAdd ? (
    <Button onClick={add.open} data-testid="mapping-new">
      <ActionIcon.add aria-hidden="true" />
      Add mapping
    </Button>
  ) : undefined;
  return (
    <div className="space-y-6" data-testid="mapping-rules">
      <Section framed title="Default mappings" help={mappingsHelp()} actions={addButton} attributes={{ 'data-testid': 'mapping-rules-card' }}>
        <MappingRulesTable reasonId={reasonId} />
      </Section>
      {canAdd && (
        <AddDialog open={add.isOpen} onOpenChange={add.setOpen} title="Add default mapping" testId="mapping-dialog">
          <MappingRuleForm reasonId={reasonId} onSaved={add.close} onCancel={add.close} />
        </AddDialog>
      )}
      <Section framed title="Effect on the last 30 days" help={effectHelp()} attributes={{ 'data-testid': 'mapping-preview-card' }}>
        <MappingPreview codeId={reasonId} />
      </Section>
    </div>
  );
}
