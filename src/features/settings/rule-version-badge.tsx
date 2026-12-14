import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { StatusBadge } from '@/features/ux-kit/status-badge';

export interface RuleVersionBadgeProps {
  /** the version the card shows (in force, else the one waiting); null when there is none */
  version: number | null;
  /** its state in one word: "Signed off", "Built-in default", "Awaiting approval" */
  word: string;
  /** the hover lines: in force since …, approved by … · date, the self-approval note */
  details: readonly string[];
  testId?: string;
}

/**
 * A rule card's version in its head (owner 14 Dec 2026): one small neutral badge, "v2 · Signed off", with the details on
 * hover and keyboard focus (in force since, approved by, self-approved) instead of rows in the card.
 */
export function RuleVersionBadge({ version, word, details, testId = 'rule-version' }: RuleVersionBadgeProps) {
  const text = version === null ? word : `v${version} · ${word}`;
  const badge = (
    <StatusBadge tone="neutral" data-testid={testId}>
      {text}
    </StatusBadge>
  );
  if (details.length === 0) return badge;
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" className="cursor-help rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`${text}. ${details.join('. ')}`}>
            {badge}
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-[420px] space-y-0.5 text-xs" data-testid={`${testId}-details`}>
          {details.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
