import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { HeadExitLink } from '@/features/month-close/head-exit-link';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import type { WorkspaceLink } from './model/workspace-links';

interface Props {
  title: string;
  detail: string;
  /** the address of the inbox as it was left (`?back=`), else `/approvals` */
  backTo: string;
  /** the record's own page, when this session read the record earlier */
  workspace?: WorkspaceLink | null;
}

/**
 * An approval address that leads to no record (page 42 ruling 13): the page frame with its eyebrow and heading, one
 * framed notice, the record's own page when known, and the way back to the inbox. No Retry: reading again changes nothing.
 */
export function ApprovalNotice({ title, detail, backTo, workspace }: Props) {
  return (
    <Page>
      <div className="space-y-4" data-testid="approval-notice">
        <PageHeader eyebrow="Overview" title={title} breadcrumbs={false} />
        <Section framed titleHidden title={title}>
          <div className="space-y-3">
            <p className="text-sm">{detail}</p>
            <div className="flex flex-wrap items-center gap-3">
              {workspace?.href && (
                <Button variant="outline" asChild>
                  <Link to={workspace.href}>
                    {workspace.label}
                    <ExitGlyph />
                  </Link>
                </Button>
              )}
              <HeadExitLink to={backTo} label="Pending approvals" />
            </div>
          </div>
        </Section>
      </div>
    </Page>
  );
}
