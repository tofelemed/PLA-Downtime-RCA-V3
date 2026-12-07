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

  @EnvInt()
  @IsInt()
  @Min(1)
  PERIOD_MATERIALIZE_LOOKBACK_HOURS = 48;

  @EnvInt()
  @IsInt()
  @Min(1)
  ACTUALS_SETTLE_SECONDS = 900;

  @EnvInt()
  @IsInt()
  @Min(1)
  ACTUALS_RECHECK_DAYS = 7;

  /** signal samples read per keyset page when a period's actuals are computed (5.13a: no cap, every page is read) */
  @EnvInt()
  @IsInt()
  @Min(1000)
  @Max(100000)
  PERIOD_SAMPLE_PAGE_SIZE = 10_000;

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
