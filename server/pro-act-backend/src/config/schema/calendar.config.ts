import { IsInt, Max, Min } from 'class-validator';
import { EnvInt } from './env-parsers';

/** Shift-instance generation, production-period materialisation, actuals and plan/flow limits. */
export class CalendarConfig {
  /** shift instances are kept generated this many operational days ahead */
  @EnvInt()
  @IsInt()
  @Min(1)
  CALENDAR_HORIZON_DAYS = 90;

  /** a calendar publication generates missing past dates at most this far back */
  @EnvInt()
  @IsInt()
  @Min(1)
  CALENDAR_BACKFILL_DAYS = 366;

  /** one period backfill covers at most this many days */
  @EnvInt()
  @IsInt()
  @Min(1)
  PERIOD_MATERIALIZE_MAX_DAYS = 92;

  /** a cadence approval whose re-derive may re-date more events than this runs as a worker job (202) */
  @EnvInt()
  @IsInt()
  @Min(1)
  CADENCE_REBUILD_SYNC_MAX_EVENTS = 1000;

  /** a cadence approval rebuilding more dates than this runs as a worker job (202) */
  @EnvInt()
  @IsInt()
  @Min(1)
  CADENCE_REBUILD_SYNC_MAX_DAYS = 31;

  @EnvInt()
  @IsInt()
  @Min(1)
  PERIOD_MATERIALIZE_LOOKBACK_HOURS = 48;

  @EnvInt()
  @IsInt()
  @Min(1)
  ACTUALS_SETTLE_SECONDS = 900;

  /** signal samples read per keyset page when a period's actuals are computed (5.13a: no cap, every page is read) */
  @EnvInt()
  @IsInt()
  @Min(1000)
  @Max(100000)
  PERIOD_SAMPLE_PAGE_SIZE = 10_000;

  /**
   * Security bound on the samples one signal may contribute to one period's actuals (all its versions together). Since
   * 5.13a-b (I08) samples are folded page by page and provenance is run-length, so the count bounds run time only: the
   * stored rows are bounded by `PROVENANCE_ENTRY_MAX` (100 000 entries ≈ 30 MB of jsonb, well below the ~255 MB
   * limit). 10 000 000 is a 10 Hz signal over 11 days, or 1 Hz over a 115-day period with its read margin. Past it
   * the signal is not quantified (`too_many_samples`).
   */
  @EnvInt()
  @IsInt()
  @Min(100000)
  @Max(50000000)
  PERIOD_SAMPLE_MAX_TOTAL = 10_000_000;

  /** upstream/downstream levels followed in the plant flow map (engine and recalculation) */
  @EnvInt()
  @IsInt()
  @Min(1)
  FLOW_MAX_DEPTH = 8;

  @EnvInt()
  @IsInt()
  @Min(1)
  PLAN_MAX_DAYS = 400;
}
