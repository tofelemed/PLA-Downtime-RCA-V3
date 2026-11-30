import { Site } from '../../calendar/entities/site.entity';
import { PlantClock } from '../../domain/time/plant-clock';

/**
 * `GET /api/v2/sites` item, `GET /api/v2/sites/{id}`, and the body of `POST` / `PATCH /api/v2/sites`
 * (plan 2.1 site fields plus the Setup UX `unitCount`).
 */
export interface SiteV2View {
  id: string;
  name: string;
  /** IANA time zone: the plant's (Task 1.4) */
  timezone: string;
  /** the plant has no valid IANA time zone; `UTC` is shown */
  timezoneFallback: boolean;
  /**
   * start of today's production day, `HH:MM`, from the plant clock: the calendar version in force owns it
   * (Task 1.5); null before the plant has a published calendar
   */
  operationalDayStart: string | null;
  isDefault: boolean;
  /** active (not retired) units of the site; the default site also counts units without a site */
  unitCount: number;
  rowVersion: number;
  createdAt: string;
}

/** What every site of a plant shows from the plant clock: its zone and today's day start. */
export interface SitePlantFacts {
  timeZone: string;
  /** the plant has no valid zone (a plant created before zones were required): `UTC` is only shown */
  zoneFallback: boolean;
  dayStart: string | null;
}

/** A plant without a valid zone: its sites still list (shown in UTC, flagged), with no production day. */
export const ZONELESS_PLANT: SitePlantFacts = {
  timeZone: 'UTC',
  zoneFallback: true,
  dayStart: null,
};

/** The plant facts at `now` (one production day per plant, decision 5). */
export function sitePlantFacts(
  clock: PlantClock,
  now: Date = new Date(),
): SitePlantFacts {
  const dayStart = clock.hasCalendar()
    ? clock.dayStartOn(clock.operationalDateAt(now)).dayStart
    : null;
  return { timeZone: clock.timeZone, zoneFallback: false, dayStart };
}

export function toSiteView(
  site: Site,
  unitCount: number,
  plant: SitePlantFacts,
): SiteV2View {
  return {
    id: site.id,
    name: site.name,
    timezone: plant.timeZone,
    timezoneFallback: plant.zoneFallback,
    operationalDayStart: plant.dayStart,
    isDefault: site.isDefault,
    unitCount,
    rowVersion: site.rowVersion,
    createdAt: site.createdAt.toISOString(),
  };
}
