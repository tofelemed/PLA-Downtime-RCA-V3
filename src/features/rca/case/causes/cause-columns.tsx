import type { RcaEvidenceItem, RcaLogicNode } from '@/api/v2/types/rca';
import type { RcaCaseCauseView } from '@/api/v2/types/rca-causes';
import type { DataTableColumn } from '@/features/ux-kit/data-table';
import { RCA_CAUSE_KIND_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';

/** P03 D12 / I1: a cause no evidence item supports is a hypothesis, said in a neutral label (never a verified look). */
export const NOT_SUPPORTED = 'Not supported by evidence';

const muted = (text: string) => <span className="text-muted-foreground">{text}</span>;

/** The cause's library entry by its name (codes stay in Configuration › RCA causes), "Retired" when it was retired. */
function CauseCodeCell({ cause }: { cause: RcaCaseCauseView }) {
  if (!cause.causeCode) return muted('No cause code');
  return (
    <span className="inline-flex flex-wrap items-center gap-1" data-testid="cause-code">
      <span>{cause.causeCode.name.trim() || cause.causeCode.code}</span>
      {!cause.causeCode.active && (
        <StatusBadge tone="neutral" data-testid="cause-code-retired">
          Retired
        </StatusBadge>
      )}
    </span>
  );
}

/** The server's word on the cause's support: "Not supported by evidence", else the supporting items by title. */
function EvidenceCell({ cause, evidence }: { cause: RcaCaseCauseView; evidence: readonly RcaEvidenceItem[] }) {
  if (cause.supportedByEvidence === false) {
    return (
      <StatusBadge tone="neutral" data-testid="cause-unsupported">
        {NOT_SUPPORTED}
      </StatusBadge>
    );
  }
  const titles = cause.evidenceIds.map((id) => evidence.find((item) => item.id === id)?.title ?? 'a removed item');
  if (titles.length === 0) return muted('—');
  return (
    <span className="line-clamp-2" data-testid="cause-evidence-links">
      {titles.join(', ')}
    </span>
  );
}

export interface CauseColumnContext {
  evidence: readonly RcaEvidenceItem[];
  nodes: readonly RcaLogicNode[];
}

/** Kind · Cause · Cause code · Evidence · Logic-tree nodes, one value per cell. */
export function causeColumns({ evidence, nodes }: CauseColumnContext): DataTableColumn<RcaCaseCauseView>[] {
  const nodeName = (id: string) => nodes.find((node) => node.id === id)?.label ?? 'a removed node';
  return [
    { id: 'kind', header: 'Kind', cell: (cause) => RCA_CAUSE_KIND_LABELS[cause.kind], nowrap: true },
    { id: 'cause', header: 'Cause', cell: (cause) => <span className="line-clamp-3 whitespace-pre-wrap">{cause.statement}</span> },
    { id: 'code', header: 'Cause code', cell: (cause) => <CauseCodeCell cause={cause} /> },
    { id: 'evidence', header: 'Evidence', cell: (cause) => <EvidenceCell cause={cause} evidence={evidence} /> },
    { id: 'nodes', header: 'Logic-tree nodes', cell: (cause) => (cause.nodeIds.length > 0 ? cause.nodeIds.map(nodeName).join(', ') : muted('—')) },
  ];
}
