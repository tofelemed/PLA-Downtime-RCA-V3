import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { codeDetailsHelp } from '../model/codes-help';
import { CodeEditor } from './code-editor';
import { CodeFacts } from './code-facts';
import { CodeHeaderActions } from './code-header-actions';

export interface CodeDetailsCardProps {
  library: CodeLibraryPath;
  code: CodeDetailView;
}

/**
 * The Details view (page 50 ruling 18): one framed card "Details" with "New sub-code" in its head and its one help.
 * Code writers edit an active code in titled parts; readers and retired codes read the same parts as text.
 */
export function CodeDetailsCard({ library, code }: CodeDetailsCardProps) {
  const { canWriteCodes } = useCapabilities();
  const editable = code.active && canWriteCodes;
  return (
    <Section framed title="Details" help={codeDetailsHelp(library)} actions={<CodeHeaderActions library={library} code={code} />} attributes={{ 'data-testid': 'code-details' }}>
      {editable ? <CodeEditor library={library} code={code} /> : <CodeFacts library={library} code={code} />}
    </Section>
  );
}
