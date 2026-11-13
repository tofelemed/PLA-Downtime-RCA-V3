import type { EventEvidencePackageView } from '@/api/v2/types/rca';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout';
import { EvidenceView } from '../components/evidence-view';
import { evidencePackageHelp } from '../model/new-case-help';

export interface EvidenceCardProps {
  /** the evidence package query of the event */
  evidence: {
    data?: EventEvidencePackageView;
    isLoading: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => unknown;
  };
}

/**
 * The evidence package the link will store (page 20 ruling 10): one framed card with one help, which holds the former
 * description word for word; the rows are `EvidenceView`'s. A failed read shows its error and Retry here.
 */
export function EvidenceCard({ evidence }: EvidenceCardProps) {
  return (
    <Section framed title="Evidence package" help={evidencePackageHelp()}>
      <DataState state={dataStateOf(evidence)} error={evidence.error} onRetry={() => void evidence.refetch()}>
        {evidence.data && <EvidenceView evidence={{ ...evidence.data }} />}
      </DataState>
    </Section>
  );
}
