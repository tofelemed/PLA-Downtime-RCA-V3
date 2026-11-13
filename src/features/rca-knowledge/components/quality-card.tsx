import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { Section } from '@/features/ux-kit/page-layout';
import { qualityHelp } from '../model/entry-help';
import { QualityBreakdown, QualityScore } from './quality-score';

/**
 * The Record quality card (page 25 ruling 10): the score beside the title in plain text (no tone, QA L11 "Record
 * quality"), the eight factors always listed, and one help button with each factor's rule and this entry's sum.
 */
export function QualityCard({ entry }: { entry: RcaKnowledgeView }) {
  return (
    <Section
      framed
      title="Record quality"
      titleAside={
        <span className="text-base font-semibold">
          <QualityScore score={entry.qualityScore} />
        </span>
      }
      help={qualityHelp(entry.quality, entry.qualityScore)}
    >
      <QualityBreakdown parts={entry.quality} />
    </Section>
  );
}
