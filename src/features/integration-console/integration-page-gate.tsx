import type { ReactNode } from 'react';
import { PageGate } from '@/features/admin/shared/page-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';

export interface IntegrationPageGateProps {
  title: string;
  children: ReactNode;
}

/**
 * Page gate of the Integration section (owner 18 Oct 2026): SuperAdmin only. The route gate checks the same capability;
 * this keeps the page closed even when it is mounted another way. The refusal carries the section's eyebrow
 * (pages 43–63 C-1). The server stays authoritative.
 */
export function IntegrationPageGate({ title, children }: IntegrationPageGateProps) {
  const { canReachIntegration } = useCapabilities();
  return (
    <PageGate title={title} allowed={canReachIntegration} deniedText="The Integration section is available to SuperAdmin only." eyebrow="Integration">
      {children}
    </PageGate>
  );
}
