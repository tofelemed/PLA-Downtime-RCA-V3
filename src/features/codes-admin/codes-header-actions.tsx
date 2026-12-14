import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { Button } from '@/features/ux-kit/controls/button';
import { ActionIcon } from '@/lib/icons';
import { CodeCreateDialog } from './codes/code-create-dialog';
import { useUrlParam } from './hooks/use-url-param';
import { LIBRARY_PATHS } from './model/code-fields';

/** "New code" in the chosen library (`?library=`), its create dialog mounted while open; at the right end of the library card head. */
export function NewCodeButton() {
  const [library] = useUrlParam<CodeLibraryPath>('library', LIBRARY_PATHS, 'reason-codes');
  const [creating, setCreating] = useState(false);
  return (
    <>
      <Button size="sm" onClick={() => setCreating(true)} data-testid="code-new">
        <ActionIcon.add aria-hidden="true" />
        New code
      </Button>
      {creating && <CodeCreateDialog library={library} parentId={null} onClose={() => setCreating(false)} />}
    </>
  );
}

/** "New rule": at the right end of the Rules card head. */
export function NewRuleButton() {
  const navigate = useNavigate();
  return (
    <Button size="sm" onClick={() => navigate('/master-data/codes-rules/rules/new')} data-testid="rule-new">
      <ActionIcon.add aria-hidden="true" />
      New rule
    </Button>
  );
}
