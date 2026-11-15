import type { StateCoverage } from '@/api/v2/types/reliability';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { availabilityText, durationOrNone, ratio } from './coverage-facts-text';

export function CoverageFacts({ coverage, format }: { coverage: StateCoverage; format: ReliabilityFormat }) {
  const availability = availabilityText(coverage, format);
  return (
    <dl className="grid grid-cols-1 gap-x-3 gap-y-1 text-sm sm:grid-cols-[14rem_1fr]" data-testid="coverage-facts">
      {/* page 51 ruling 31: the denominator named; no "Provisional" badge (that word is for revisions) */}
      <dt className="text-muted-foreground">Scheduled availability</dt>
      <dd>{availability.text}</dd>
      <dt className="text-muted-foreground">Data covers</dt>
      <dd>{coverage.coverage === null ? 'Not computed: no scheduled time' : `${ratio(coverage.coverage, format)} of the scheduled time`}</dd>
      <dt className="text-muted-foreground">On observed time only</dt>
      {/* absence words, never a bare dash (shared rule; UI review 51, 15 Nov) */}
      <dd>{coverage.knownTimeAvailability === null ? 'Not computed: no observed time' : `${ratio(coverage.knownTimeAvailability, format)} (not the certified availability)`}</dd>
      <dt className="text-muted-foreground">Scheduled time</dt>
      <dd>{format.duration(coverage.scheduledSeconds)}</dd>
      <dt className="text-muted-foreground">Running · known stopped · unknown</dt>
      <dd>
        {durationOrNone(coverage.runningSeconds, format)} · {durationOrNone(coverage.knownStoppedSeconds, format)} · {durationOrNone(coverage.unknownSeconds, format)}
      </dd>
    </dl>
  );
}
