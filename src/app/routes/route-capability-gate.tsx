import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PageGate } from '@/features/admin/shared/page-gate';
import type { CapabilityKey } from '@/features/auth/capabilities';
import { useCapabilities } from '@/features/auth/use-capabilities';

export interface RouteCapabilityGateProps {
  /** the capability of the selected plant the route needs; none = open to every signed-in user */
  requires?: CapabilityKey;
  /** heading of the denied page */
  title?: string;
  /** the denied page's one way onward, as a flat link (owner D16); none by default */
  back?: { to: string; label: string };
  /** the menu section as the denied page's eyebrow, with no breadcrumb (page header pattern, UI review 9.17) */
  eyebrow?: string;
  children: ReactNode;
}

/**
 * Route-level capability guard (UX audit B-7): a typed URL the menu would not list shows one denied
 * page (the shared `PageGate`) instead of a page frame full of 403 alerts. The server stays authoritative.
 */
export function RouteCapabilityGate({ requires, title = 'Page', back, eyebrow, children }: RouteCapabilityGateProps) {
  const capabilities = useCapabilities();
  if (!requires || capabilities[requires]) return <>{children}</>;
  const onward = back ? (
    <Link to={back.to} className="text-sm font-medium text-action-primary hover:underline">
      {back.label}
    </Link>
  ) : undefined;
  return (
    <PageGate title={title} allowed={false} deniedText={`Your roles in this plant do not include ${title}.`} onward={onward} eyebrow={eyebrow}>
      {null}
    </PageGate>
  );
}
