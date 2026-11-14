import { PageBand } from '@/features/ux-kit/band';
import { cn } from '@/lib/utils';

export type DelegationsShow = 'in_force' | 'all';

const SEGMENTS: readonly { value: DelegationsShow; label: string }[] = [
  { value: 'in_force', label: 'In force' },
  { value: 'all', label: 'All' },
];

/** A segment of the control: the selected one is the selected surface with primary text (design system §13 rule 7). */
const segmentClass = (selected: boolean) =>
  cn(
    'h-9 rounded-md px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    selected ? 'bg-surface-selected font-semibold text-action-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
  );

/**
 * The band of the delegation list (page 61 ruling 3): a segmented control "In force · All" named "Show", kept in the
 * URL by the page. Nothing to fold on a phone: both segments stay visible.
 */
export function DelegationsBand({ show, onChange }: { show: DelegationsShow; onChange: (next: DelegationsShow) => void }) {
  return (
    <PageBand label="Delegations scope" testId="delegations-band">
      <div role="group" aria-label="Show" className="inline-flex gap-1 rounded-md border p-0.5">
        {SEGMENTS.map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={show === value} className={segmentClass(show === value)} onClick={() => onChange(value)}>
            {label}
          </button>
        ))}
      </div>
    </PageBand>
  );
}
