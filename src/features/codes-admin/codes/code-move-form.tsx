import { useState } from 'react';
import { useChangeCode, useCodeList } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { useCodesSaveFeedback } from '../hooks/use-codes-save-feedback';
import { moveTargets } from '../model/code-tree';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export interface CodeMoveFormProps {
  library: CodeLibraryPath;
  code: CodeDetailView;
}

const ROOT = 'root';

/**
 * "Move under" (code writers only, page 50 ruling 18): a new parent from the shared search select at the form height
 * ("Top level" for a sub-code); the server re-paths the subtree and refuses cycles (422). A move ends in a toast, a
 * refusal in the red alert above the picker.
 */
export function CodeMoveForm({ library, code }: CodeMoveFormProps) {
  const lookup = useCodeList(library, {});
  const change = useChangeCode(library);
  const feedback = useCodesSaveFeedback();
  const [parentId, setParentId] = useState('');
  const options = [
    ...(code.parentId ? [{ value: ROOT, label: 'Top level' }] : []),
    ...moveTargets(lookup.items, code.id).map((entry) => ({ value: entry.id, label: codeNameLabel(entry) })),
  ];
  const movedText = parentId === ROOT ? `${code.code} moved to the top level` : `${code.code} moved under ${options.find((option) => option.value === parentId)?.label ?? 'its new parent'}`;
  const move = () =>
    feedback
      .run(() => change.submit({ code, body: { parentId: parentId === ROOT ? null : parentId } }), movedText)
      .then(() => setParentId(''))
      .catch(() => undefined);
  return (
    <div className="space-y-2" data-testid="code-move">
      {feedback.alert}
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <Label id="code-move-target-label">Move under</Label>
          <ObjectSearchSelect
            mode="single"
            size="form"
            label="Move under"
            allLabel={lookup.isLoading ? 'Loading codes…' : 'Choose a new parent…'}
            options={options}
            selected={parentId ? [parentId] : []}
            onChange={(next) => setParentId(next[0] ?? '')}
            testId="code-move-target"
          />
        </div>
        <Button variant="outline" onClick={move} disabled={parentId === '' || change.isPending} data-testid="code-move-submit">
          Move
        </Button>
      </div>
    </div>
  );
}
