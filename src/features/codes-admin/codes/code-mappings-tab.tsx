import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { AddDialog, useAddDialog } from '@/features/ux-kit/add-dialog';
import { Section } from '@/features/ux-kit/page-layout';
import { ActionIcon } from '@/lib/icons';
import { mappingsHelp } from '../model/codes-help';
import { MappingPreview } from './mapping-preview';
import { MappingRuleForm } from './mapping-rule-form';
import { MappingRulesTable } from './mapping-rules-table';

/**
 * Default mappings of a reason code (spec §3.2; owner 14 Dec 2026): the framed "Default mappings" card with "Add mapping"
 * (small) in its head for writers on an active code and its "?" (which default wins: a hard rule), then the framed
 * "Effect on the last 30 days" card.
 */
export function CodeMappingsTab({ reasonId, active }: { reasonId: string; active: boolean }) {
  const { canWriteCodes } = useCapabilities();
  const add = useAddDialog();
  const canAdd = canWriteCodes && active;
  const addButton = canAdd ? (
    <Button size="sm" onClick={add.open} data-testid="mapping-new">
      <ActionIcon.add aria-hidden="true" />
      Add mapping
    </Button>
  ) : undefined;
  return (
    <div className="space-y-4" data-testid="mapping-rules">
      <Section framed title="Default mappings" help={mappingsHelp()} actions={addButton} attributes={{ 'data-testid': 'mapping-rules-card' }}>
        <MappingRulesTable reasonId={reasonId} />
      </Section>
      {canAdd && (
        <AddDialog open={add.isOpen} onOpenChange={add.setOpen} title="Add default mapping" testId="mapping-dialog">
          <MappingRuleForm reasonId={reasonId} onSaved={add.close} onCancel={add.close} />
        </AddDialog>
      )}
      <MappingPreview codeId={reasonId} />
    </div>
  );
}
