import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { ApprovalWorkspaceButton } from './approval-detail-header';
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
 * An approval address that leads to no record (page 42 ruling 13): the page frame with its parent link back to the
 * inbox as it was left, one framed notice, and the record's own page when known. No Retry: reading again changes nothing.
 */
export function ApprovalNotice({ title, detail, backTo, workspace }: Props) {
  return (
    <Page>
      <div className="space-y-4" data-testid="approval-notice">
        <PageHeader parent={{ to: backTo, label: 'Pending approvals' }} title={title} />
        <Section framed titleHidden title={title}>
          <div className="space-y-3">
            <p className="text-sm">{detail}</p>
            {workspace?.href && <ApprovalWorkspaceButton link={workspace} />}
          </div>
        </Section>
      </div>
    </Page>
  );
}
