import { useSiteList } from '@/api/v2/queries/sites';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/features/ux-kit/controls/select';
import type { SiteV2View } from '@/api/v2/types/sites';
import { usePlantClockDay } from '@/features/ux-kit/use-plant-clock-day';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { useShowsSites } from '@/features/ux-kit/use-shows-sites';
import { ReadOnlyField } from '../components/read-only-field';

/** The default-site choice: sends `siteId: null` (radix selects take no empty value). */
const DEFAULT = '__default__';

const HINT_ID = 'siteId-hint';

export interface SiteSelectProps {
  /** the unit's site; '' = the plant's default site */
  value: string;
  onChange: (siteId: string) => void;
  disabled?: boolean;
  /** read-only users see the site's name as text */
  asText?: boolean;
}

/** `HH:mm` of a stored time (`06:00:00` → `06:00`); null when it is not a time. */
function dayStartText(value: string | null | undefined): string | null {
  const match = /^(\d{2}):(\d{2})/.exec(value ?? '');
  return match ? `${match[1]}:${match[2]}` : null;
}

/**
 * What the chosen site sets (page 46 Ask 46.2 (a)): "Asia/Tehran · production day starts 06:00", the plant's zone and
 * the server plant clock's day start (Task 1.8b) for what the site does not say; "not configured" when neither has one,
 * never midnight. Null until the zone is known.
 */
function useSiteHint(site: SiteV2View | undefined): string | null {
  const { timezone } = usePlantTimezone();
  const clock = usePlantClockDay();
  const zone = site?.timezone || timezone;
  const dayStart = dayStartText(site?.operationalDayStart) ?? clock.dayStart;
  if (!zone || (!dayStart && clock.loading)) return null;
  return hintText(zone, dayStart);
}

const hintText = (zone: string, dayStart: string | null) =>
  dayStart ? `${zone} · production day starts ${dayStart}` : `${zone} · production day start not configured`;

interface ChosenSite {
  /** the select's value: DEFAULT for the default site */
  current: string;
  /** the chosen site, when the list knows it */
  site: SiteV2View | undefined;
  /** its words: "HDPE plant (default)" or the site's name */
  label: string;
}

/** The chosen site among the plant's sites: '' or the default site's id is the default site. */
function chosenSiteOf(sites: readonly SiteV2View[], value: string): ChosenSite {
  const defaultSite = sites.find((site) => site.isDefault);
  if (!value || value === defaultSite?.id) return { current: DEFAULT, site: defaultSite, label: defaultSite ? `${defaultSite.name} (default)` : 'Default site' };
  const site = sites.find((entry) => entry.id === value);
  return { current: value, site, label: site?.name ?? '' };
}

/**
 * Site of a production unit among the sites of the selected plant (`GET /v2/sites`). The default site is the
 * first choice and is stored as "no site" (null); a unit already saved on the default site by id keeps it until
 * another choice is made. The hint says what the chosen site sets. A plant that shows no sites (`useShowsSites`) has no
 * choice: the same words stand as the plant's, and the unit keeps the site it is saved on.
 */
export function SiteSelect({ value, onChange, disabled, asText }: SiteSelectProps) {
  const showsSites = useShowsSites();
  const sites = useSiteList();
  const others = sites.items.filter((site) => !site.isDefault);
  const chosen = chosenSiteOf(sites.items, value);
  const defaultLabel = chosenSiteOf(sites.items, '').label;
  const hint = useSiteHint(chosen.site);
  if (!showsSites) return hint ? <ReadOnlyField label="Plant time zone and production day" value={hint} /> : null;
  if (asText) return <ReadOnlyField label="Site" value={chosen.label} />;
  return (
    <div className="space-y-1.5">
      <Label htmlFor="siteId">Site</Label>
      <Select value={chosen.current} onValueChange={(next) => onChange(next === DEFAULT ? '' : next)} disabled={disabled}>
        <SelectTrigger id="siteId" aria-describedby={hint ? HINT_ID : undefined}>
          <SelectValue placeholder={sites.isLoading ? 'Loading sites…' : 'Default site'} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={DEFAULT}>{defaultLabel}</SelectItem>
          {others.map((site) => (
            <SelectItem key={site.id} value={site.id}>
              {site.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint && <p id={HINT_ID} className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
