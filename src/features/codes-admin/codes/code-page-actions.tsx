import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import type { ViewMode } from '@/features/pla-analytics/model/view-modes';
import { Button } from '@/features/ux-kit/controls/button';
import { useEditMode } from '../hooks/use-edit-mode';
import { CodeHeaderActions } from './code-header-actions';
import { CodeRetireAction } from './code-retire-action';

export interface CodePageActionsProps {
  library: CodeLibraryPath;
  code: CodeDetailView;
  views: readonly ViewMode[];
  view: string;
}

/**
 * Top right of a code's page (owner 14 Dec 2026): the views, then for code writers on an active code "New sub-code"
 * (hierarchical libraries), "Retire code…" (grey) and "Edit" (primary, while the details are read).
 */
export function CodePageActions({ library, code, views, view }: CodePageActionsProps) {
  const { canWriteCodes } = useCapabilities();
  const edit = useEditMode();
  const writable = canWriteCodes && code.active;
  return (
    <>
      <ViewRow param="tab" options={views} label="Views of this code" reset={['edit']} />
      {writable && <CodeHeaderActions library={library} code={code} />}
      {writable && <CodeRetireAction library={library} code={code} />}
      {writable && !(edit.editing && view === 'details') && (
        <Button onClick={edit.start} data-testid="code-edit">
          Edit
        </Button>
      )}
    </>
  );
}
