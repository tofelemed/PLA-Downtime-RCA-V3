import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, type StatusTone } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { IntegrationCard } from '../components/integration-card';
import type { StageResult } from '../model/stages';

/** Done success, Needs attention warning, Not done yet neutral (page 56 ruling 10). */
const STATUS: Readonly<Record<StageResult['status'], { tone: StatusTone; text: string }>> = {
  done: { tone: 'success', text: 'Done' },
  attention: { tone: 'warning', text: 'Needs attention' },
  pending: { tone: 'neutral', text: 'Not done yet' },
};

const STAGES_HELP = {
  eyebrow: 'Connection',
  sections: [{ heading: 'What it shows', text: 'The UX06 stages of a PI connection, in the order they are done: each with its result, what was found and when.' }],
};

/** UX06 checklist of one connection (page 56 C25): every stage with its result as a status badge, and its time. */
export function StageTracker({ stages, timezone }: { stages: readonly StageResult[]; timezone: string }) {
  const { number } = useNumberFormat();
  const { shortDateTime } = useShortForms(timezone);
  return (
    <IntegrationCard title="Stages" help={STAGES_HELP}>
      <ol className="space-y-3" aria-label="Integration stages" data-testid="stage-tracker">
        {stages.map((stage, index) => {
          const status = STATUS[stage.status];
          return (
            <li key={stage.key} className="space-y-1 text-sm" data-testid="stage" data-stage={stage.key} data-status={stage.status}>
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {number(index + 1)}. {stage.label}
                <StatusBadge tone={status.tone} icon={toneIcon(status.tone)}>{status.text}</StatusBadge>
              </p>
              <p className="text-xs text-muted-foreground">
                {stage.detail}
                {stage.at && ` · ${shortDateTime(stage.at)}`}
              </p>
            </li>
          );
        })}
      </ol>
    </IntegrationCard>
  );
}
