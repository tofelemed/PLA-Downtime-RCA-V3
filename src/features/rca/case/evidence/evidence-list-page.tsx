import { LinkedRecordsCard } from '../../links/linked-records-card';
import { EvidenceItemsCard } from './evidence-items-card';

/**
 * `/rca/:caseId/evidence` (P03 §10 item 5, D8): what we know — the evidence items, then the records linked to the
 * investigation (events, loss lines, occurrences, work orders), each card with its own filters and buttons.
 */
export function EvidenceListPage() {
  return (
    <div className="space-y-4">
      <EvidenceItemsCard />
      <LinkedRecordsCard />
    </div>
  );
}
