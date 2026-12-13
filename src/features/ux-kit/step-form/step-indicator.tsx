import { cn } from '@/lib/utils';
import { StatusIcon } from '@/lib/icons';

export interface StepIndicatorProps {
  labels: readonly string[];
  current: number;
  reached: number;
  onSelect: (index: number) => void;
}

/** "1 Event · 2 Time · 3 Loss · 4 Review": done steps show a check and reopen on click; later steps wait for Next. */
export function StepIndicator({ labels, current, reached, onSelect }: StepIndicatorProps) {
  return (
    <ol className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]" aria-label="Steps" data-testid="step-indicator">
      {labels.map((label, index) => {
        const done = index < current;
        const open = index <= reached && index !== current;
        return (
          <li key={label} className="flex items-center gap-2">
            <button
              type="button"
              className={cn('flex items-center gap-2 rounded-md', open ? 'cursor-pointer hover:text-foreground' : 'cursor-default', index === current ? 'font-medium text-foreground' : 'text-muted-foreground')}
              onClick={() => onSelect(index)}
              disabled={!open}
              title={index > reached ? 'Finish the earlier steps first' : undefined}
              aria-current={index === current ? 'step' : undefined}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'grid h-5 w-5 place-items-center rounded-full border text-xs tabular-nums',
                  index === current && 'border-primary bg-primary text-primary-foreground',
                  done && 'border-primary text-primary',
                  index > current && 'border-border-strong',
                )}
              >
                {done ? <StatusIcon.selected className="h-3 w-3" /> : index + 1}
              </span>
              {label}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
