import type { ReactNode } from 'react';
import { pageNameOf } from '@/features/auth/navigation-items';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { attributesListOf } from './attribute-form-model';

export interface AttributeSubPageProps {
  /** the level whose list the parent link opens; the Units list while the attribute loads */
  level: string | null;
  /** the attribute's display name, or the task ("New attribute") */
  title: string;
  titleAside?: ReactNode;
  /** Delete (grey) and Edit (primary), top right */
  actions?: ReactNode;
  children: ReactNode;
}

/** An attribute's page or the New attribute form: "Admin panel › <attribute>", the parent opening the list at the level. */
export function AttributeSubPage({ level, title, titleAside, actions, children }: AttributeSubPageProps) {
  return (
    <Page>
      <PageHeader parent={{ to: attributesListOf(level ?? 'Unit'), label: pageNameOf('/admin') }} title={title} titleAside={titleAside} actions={actions} />
      {children}
    </Page>
  );
}
