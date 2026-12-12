import type { ReactNode } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { EditorSheet } from '@/features/ux-kit/editor-sheet';
import { Section } from '@/features/ux-kit/page-layout';
import { ActionIcon } from '@/lib/icons';
import type { PolicyEditor } from './use-policy-editor';

export interface PolicySectionProps {
  title: string;
  /** the card's one help (page 51 ruling 5) */
  help: CardHelpContent;
  editor: PolicyEditor;
  /** the form of a new version; null hides "Propose new version" (a reader, or the version in force still loading) */
  form: ReactNode;
  /** opt-in: actions before "Propose new version" (the derived-stop preview, ruling 11) */
  actions?: ReactNode;
  /** the read-only summary of the version in force */
  children: ReactNode;
}

/**
 * One card of Stop and plan policy (page 51 rulings 5, 13, 17): a framed card with the version in force as a summary,
 * "Propose new version" (outline) in its head, its one help last; the form opens in a side panel without a title ⓘ (the
 * sentence is in the help and the result dialog).
 */
export function PolicySection({ title, help, editor, form, actions, children }: PolicySectionProps) {
  const record = form ? (
    <Button type="button" variant="outline" aria-label={`Propose new version of ${title}`} onClick={() => editor.setOpen(true)}>
      <ActionIcon.edit className="h-4 w-4" aria-hidden="true" />
      Propose new version
    </Button>
  ) : null;
  return (
    <Section framed title={title} help={help} actions={actions || record ? <>{actions}{record}</> : undefined}>
      {children}
      {form && (
        <EditorSheet open={editor.isOpen} onOpenChange={editor.setOpen} title={`${title}: new version`}>
          <div>{form}</div>
        </EditorSheet>
      )}
      {editor.saving.feedback.dialog}
    </Section>
  );
}
