import { PageBand } from '@/features/ux-kit/band';
import { BandSelect } from '../components/band-select';
import { DASHBOARD_PRESETS, type DashboardPresetKey } from '../model/dashboard-scope';

const PRESET_KEYS: readonly DashboardPresetKey[] = DASHBOARD_PRESETS.map((preset) => preset.key);
const presetLabel = (key: DashboardPresetKey) => DASHBOARD_PRESETS.find((preset) => preset.key === key)?.label ?? key;

export interface DashboardBandProps {
  nodeText: string;
  note: string | null;
  orgOnly: boolean;
  window: DashboardPresetKey;
  onWindow: (key: DashboardPresetKey) => void;
}

/**
 * The Dashboard's band (page 39 rulings 2 and 3): the scope in words from the header's selection (the dashboard follows
 * the header's hierarchy, so it is not a second field), then the time period; below 640 px one summary button. The one
 * note sits under the band.
 */
export function DashboardBand({ nodeText, note, orgOnly, window, onWindow }: DashboardBandProps) {
  return (
    <div className="space-y-2">
      <PageBand label="Dashboard scope" testId="dashboard-band" summary={`${nodeText} · ${presetLabel(window)}`}>
        <span className="text-sm font-medium" data-testid="dashboard-node">
          {nodeText}
        </span>
        <BandSelect id="dashboard-window" label="Time period" value={window} options={PRESET_KEYS} labelOf={presetLabel} onChange={onWindow} widthClass="sm:w-36" />
      </PageBand>
      {note && (
        <p className="text-sm text-muted-foreground" data-testid={orgOnly ? 'dashboard-org-note' : 'dashboard-asset-note'}>
          {note}
        </p>
      )}
    </div>
  );
}
