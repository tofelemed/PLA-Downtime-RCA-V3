import { Suspense, type ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import type { Evidence } from './evidence-registry';

const Loading = ({ height }: { height: string }) => <Skeleton className={`${height} w-full`} />;

/**
 * The full decision page of a review whose figures live elsewhere: the lead evidence beside "Your decision" (the decision
 * top right from 1024 px; below, the evidence is read first), then the details full width.
 */
export function EvidenceLayout({ item, evidence, decision }: { item: ApprovalItem; evidence: Evidence; decision: ReactNode }) {
  const { Lead, Details } = evidence;
  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]" data-testid="approval-evidence">
        <div className="min-w-0">
          <Suspense fallback={<Loading height="h-48" />}>
            <Lead item={item} />
          </Suspense>
        </div>
        <div className="min-w-0">{decision}</div>
      </div>
      <Suspense fallback={<Loading height="h-64" />}>
        <Details item={item} />
      </Suspense>
    </>
  );
}
