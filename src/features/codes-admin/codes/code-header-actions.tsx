import { useState } from 'react';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ActionIcon } from '@/lib/icons';
import { LIBRARIES } from '../model/code-fields';
import { CodeCreateDialog } from './code-create-dialog';

export interface CodeHeaderActionsProps {
  library: CodeLibraryPath;
  code: CodeDetailView;
}

/** "New sub-code" (grey) at the top right of a code's page, for code writers on an active code of a hierarchical library. */
export function CodeHeaderActions({ library, code }: CodeHeaderActionsProps) {
  const { canWriteCodes } = useCapabilities();
  const [creating, setCreating] = useState(false);
  if (!(canWriteCodes && code.active && LIBRARIES[library].hierarchical)) return null;
  return (
    <>
      <Button variant="secondary" onClick={() => setCreating(true)} data-testid="code-new-child">
        <ActionIcon.add aria-hidden="true" />
        New sub-code
      </Button>
      {creating && <CodeCreateDialog library={library} parentId={code.id} onClose={() => setCreating(false)} />}
    </>
  );
}
