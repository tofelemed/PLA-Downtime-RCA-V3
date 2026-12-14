import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { CodeEditor } from './code-editor';
import { CodeFacts } from './code-facts';

export interface CodeDetailsCardProps {
  library: CodeLibraryPath;
  code: CodeDetailView;
  /** `?edit=1`: code writers edit an active code */
  editing: boolean;
  /** leave edit mode (after a save or Cancel) */
  onDone: () => void;
}

/**
 * The Details view (owner 14 Dec 2026): the code's parts as label and value rows; after "Edit" (code writers, active
 * codes) one framed card with the editor. No help: the one rule (a default mapping wins) is on its part's hover.
 */
export function CodeDetailsCard({ library, code, editing, onDone }: CodeDetailsCardProps) {
  const { canWriteCodes } = useCapabilities();
  if (editing && code.active && canWriteCodes) {
    return (
      <Section framed title="Edit details" attributes={{ 'data-testid': 'code-details' }}>
        <CodeEditor library={library} code={code} onDone={onDone} />
      </Section>
    );
  }
  return (
    <div data-testid="code-details">
      <CodeFacts library={library} code={code} />
    </div>
  );
}
