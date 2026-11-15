import type { ReactNode } from 'react';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';

export interface PageGateProps {
  title: string;
  /** whether the user's roles in the selected plant reach this page */
  allowed: boolean;
  /** the refusal text, in the current words: "Your roles in this plant do not include User management." */
  deniedText: string;
  /** one way onward under the refusal (e.g. a flat link back to the section's overview); none by default */
  onward?: ReactNode;
  /**
   * the menu section of the page ("Production loss analysis"): the denied page then has the page header pattern —
   * eyebrow and title, no breadcrumb — at the page's own width (UI review 9.17)
   */
  eyebrow?: string;
  children: ReactNode;
}

/**
 * Shows the page only with a selected plant and the needed capability; otherwise one header and a
 * plain explanation (the menu already hides the page; this covers a typed URL).
 */
export function PageGate({ title, allowed, deniedText, onward, eyebrow, children }: PageGateProps) {
  const tenantId = useV2TenantId();
  if (tenantId && allowed) return <>{children}</>;
  return (
    <Page width={eyebrow ? 'wide' : 'default'}>
      {eyebrow ? <PageHeader eyebrow={eyebrow} title={title} breadcrumbs={false} /> : <PageHeader title={title} />}
      <DataState state="no-permission" detail={tenantId ? deniedText : 'Choose a plant first.'} />
      {/* centred under the default narrow refusal; at the start edge of the full-width page header pattern */}
      {tenantId && onward && <p className={eyebrow ? undefined : 'text-center'}>{onward}</p>}
    </Page>
  );
}
