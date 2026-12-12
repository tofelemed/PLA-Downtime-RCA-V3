import type { FmeaCause, FmeaContent, FmeaEffect } from '@/api/v2/types/rca-analyses';
import { Button } from '@/features/ux-kit/controls/button';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { ActionIcon, StatusIcon } from '@/lib/icons';
import { rowId } from '../../../../model/analysis-settings';
import { useCaseWorkspace } from '../../../case-context';
import { useToolDraft } from '../tool-draft';
import { ToolTextField } from '../tool-fields';
import { ToolPart } from '../tool-part';
import { SaveBar, ToolFrame, type ToolRecord } from '../tool-record';
import { causeFields, effectFields } from './fmea-fields';
import { causeStatus, contentOf, rpnText } from './fmea-model';
import { FmeaStackedRow, FmeaTableRow } from './fmea-rows';
import { FmeaTable, type FmeaColumn } from './fmea-table';

const replaced = <T extends { id: string }>(items: readonly T[], next: T) => items.map((item) => (item.id === next.id ? next : item));
const without = <T extends { id: string }>(items: readonly T[], id: string) => items.filter((item) => item.id !== id);

const EFFECT_COLUMNS: FmeaColumn[] = [{ label: '#', numeric: true }, { label: 'Effect' }, { label: 'Severity', numeric: true }, { label: 'Current controls' }];
const CAUSE_COLUMNS: FmeaColumn[] = [
  { label: '#', numeric: true },
  { label: 'Cause' },
  { label: 'Occurrence', numeric: true },
  { label: 'Detection', numeric: true },
  { label: 'Detection control' },
  { label: 'Recommended actions' },
  { label: 'RPN', numeric: true },
  { label: 'Assessment' },
];

function AddRowButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button type="button" variant="outline" className="justify-self-start" onClick={onClick}>
      <ActionIcon.add aria-hidden="true" className="h-4 w-4" />
      {label}
    </Button>
  );
}

interface SectionProps {
  content: FmeaContent;
  setContent: (next: FmeaContent) => void;
  readOnly: boolean;
  /** from 640 px a table; below, stacked rows (ruling 29) */
  wide: boolean;
}

function EffectsSection({ content, setContent, readOnly, wide }: SectionProps) {
  const Row = wide ? FmeaTableRow : FmeaStackedRow;
  const setEffects = (effects: FmeaEffect[]) => setContent({ ...content, effects });
  const addEffect = () => setEffects([...content.effects, { id: rowId('effect', content.effects), description: '', severity: null, currentControls: '' }]);
  return (
    <ToolPart title="Effects">
      <FmeaTable caption="Effects" columns={EFFECT_COLUMNS} editable={!readOnly} stacked={!wide} empty={content.effects.length === 0}>
        {content.effects.map((effect, index) => (
          <Row
            key={effect.id}
            testId="fmea-effect"
            number={index + 1}
            fields={effectFields({ item: effect, index, readOnly, onChange: (next) => setEffects(replaced(content.effects, next)) })}
            remove={readOnly ? null : { label: `Remove effect ${index + 1}`, onRemove: () => setEffects(without(content.effects, effect.id)) }}
          />
        ))}
      </FmeaTable>
      {!readOnly && <AddRowButton label="Add effect" onClick={addEffect} />}
    </ToolPart>
  );
}

function CausesSection({ content, setContent, readOnly, wide, record }: SectionProps & { record: ToolRecord<'fmea'> }) {
  const { text } = useNumberFormat();
  const Row = wide ? FmeaTableRow : FmeaStackedRow;
  const scored = (id: string) => record?.causes.find((cause) => cause.id === id);
  const setCauses = (causes: FmeaCause[]) => setContent({ ...content, causes });
  const addCause = () =>
    setCauses([...content.causes, { id: rowId('cause', content.causes), description: '', occurrence: null, detection: null, detectionControl: null, recommendedActions: [] }]);
  return (
    <ToolPart title="Causes">
      <FmeaTable caption="Causes" columns={CAUSE_COLUMNS} editable={!readOnly} stacked={!wide} empty={content.causes.length === 0}>
        {content.causes.map((cause, index) => (
          <Row
            key={cause.id}
            testId="fmea-cause"
            number={index + 1}
            fields={causeFields({ item: cause, index, readOnly, onChange: (next) => setCauses(replaced(content.causes, next)), rpn: text(rpnText(scored(cause.id))), status: causeStatus(scored(cause.id)) })}
            remove={readOnly ? null : { label: `Remove cause ${index + 1}`, onRemove: () => setCauses(without(content.causes, cause.id)) }}
          />
        ))}
      </FmeaTable>
      {record && !record.complete && (
        <p className="flex items-center gap-1.5 text-sm" data-testid="fmea-incomplete">
          <StatusIcon.warning aria-hidden="true" className="h-4 w-4" />
          Not every rating is filled in yet.
        </p>
      )}
      {!readOnly && <AddRowButton label="Add cause" onClick={addCause} />}
    </ToolPart>
  );
}

function Editor({ record, save }: { record: ToolRecord<'fmea'>; save: (body: FmeaContent) => Promise<unknown> }) {
  const { rca, readOnly } = useCaseWorkspace();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [content, setContent] = useToolDraft<FmeaContent>(() => contentOf(record, rca.title.slice(0, 255)));
  const section = { content, setContent, readOnly, wide };
  return (
    <div className="space-y-5" data-testid="fmea-tool">
      <ToolTextField id="fmea-mode" label="Failure mode" value={content.failureMode} maxLength={255} onChange={(failureMode) => setContent({ ...content, failureMode })} />
      <EffectsSection {...section} />
      <CausesSection {...section} record={record} />
      <div className="border-t pt-3">
        <SaveBar
          onSave={() => save(content)}
          disabled={content.failureMode.trim() === '' || content.effects.length === 0 || content.causes.length === 0}
          hint="Name the failure mode and add an effect and a cause; ratings may be filled in later."
          label="Save FMEA"
          updatedAt={record?.updatedAt}
        />
      </div>
    </div>
  );
}

/** FMEA: effects and causes of a failure mode, scored with the RCA policy's rules when saved (the rules are in the help). */
export function FmeaTool() {
  return <ToolFrame tool="fmea">{(record, save) => <Editor record={record} save={save} />}</ToolFrame>;
}
