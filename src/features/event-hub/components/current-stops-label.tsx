import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { ProductionEventView } from '@/api/v2/types/events';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { StatusIcon } from '@/lib/icons';
import { useCurrentStops } from '../hooks/use-current-stops';
import { CurrentStop } from './current-stops-panel';
import { ControlPlaceProvider } from '@/features/ux-kit/controls/control-place';

export interface CurrentStopsLabelProps {
  unitIds: readonly string[];
  onClose: (event: ProductionEventView) => void;
  onCode?: (event: ProductionEventView) => void;
}

const LABEL_CLASS = 'whitespace-nowrap text-xs font-medium text-muted-foreground';
const OPEN_CLASS =
  'inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full border border-transparent bg-status-info-bg px-2 text-xs font-medium text-status-info-fg hover:border-status-info-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/**
 * The stops of the chosen units running now (§16.2, stops only; independent of the window) as a small label beside the
 * Window figures title (owner 13 Dec 2026): "Current stops: none open", or "Current stops: 2 open" that opens the
 * running stops as compact cards with Open, Close stop and Code (page 29 ruling 9's actions, kept).
 */
export function CurrentStopsLabel({ unitIds, onClose, onCode }: CurrentStopsLabelProps) {
  const { number } = useNumberFormat();
  const query = useCurrentStops(unitIds);
  const stops = flattenPages(query.data?.pages);
  if (query.isLoading || query.isError) return null;
  if (stops.length === 0) {
    return (
      <span className={LABEL_CLASS} data-testid="current-stops" data-empty="true">
        Current stops: none open
      </span>
    );
  }
  const count = `${number(stops.length)}${query.hasNextPage ? '+' : ''}`;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={OPEN_CLASS} data-testid="current-stops">
          <StatusIcon.live aria-hidden className="h-3 w-3" />
          {`Current stops: ${count} open`}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-96 w-80 overflow-y-auto p-2">
        <ControlPlaceProvider place={null}>
          <ul aria-label="Current stops" className="grid gap-2">
            {stops.map((stop) => (
              <CurrentStop key={stop.id} stop={stop} onClose={onClose} onCode={onCode} />
            ))}
          </ul>
        </ControlPlaceProvider>
      </PopoverContent>
    </Popover>
  );
}
