import { useState } from 'react';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { Button } from '@/components/ui/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ActionIcon } from '@/lib/icons';
import { LIBRARIES } from '../model/code-fields';
import { canHaveChildren } from '../model/code-tree';
import { CodeCreateDialog } from './code-create-dialog';

export interface CodeHeaderActionsProps {
  library: CodeLibraryPath;
  code: CodeDetailView;
}

/**
 * The Details card head's action (page 50 rulings 18, W19): "New sub-code" for code writers on an active code of a
 * hierarchical library. Retire moved to the editor's foot and the valuation status into the Valuation part.
 */
export function CodeHeaderActions({ library, code }: CodeHeaderActionsProps) {
  const { canWriteCodes } = useCapabilities();
  const [creating, setCreating] = useState(false);
  if (!(canWriteCodes && code.active && LIBRARIES[library].hierarchical && canHaveChildren(code))) return null;
  return (
    <>
      <Button variant="outline" onClick={() => setCreating(true)} data-testid="code-new-child">
        <ActionIcon.add aria-hidden="true" />
        New sub-code
      </Button>
      {creating && <CodeCreateDialog library={library} parentId={code.id} onClose={() => setCreating(false)} />}
    </>
  );
}
