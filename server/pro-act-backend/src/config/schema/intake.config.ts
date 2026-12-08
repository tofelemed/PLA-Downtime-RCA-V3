import { IsInt, Min } from 'class-validator';
import { EnvInt } from './env-parsers';

/** Intake subscription leases, replay and the derived-stop engine. */
export class IntakeConfig {
  @EnvInt()
  @IsInt()
  @Min(1)
  INTAKE_LEASE_SECONDS = 60;

  @EnvInt()
  @IsInt()
  @Min(1)
  REPLAY_PAGE_SIZE = 200;

  @EnvInt()
  @IsInt()
  @Min(1)
  REPLAY_LEASE_SECONDS = 120;

  @EnvInt()
  @IsInt()
  @Min(1)
  STATE_ENGINE_LOOKBACK_HOURS = 24;

  @EnvInt()
  @IsInt()
  @Min(1)
  STATE_ENGINE_LATE_SAMPLE_HOURS = 168;

  /** attempts of a normaliser on a transient database failure (deadlock, lost connection) before it is quarantined */
  @EnvInt()
  @IsInt()
  @Min(1)
  NORMALIZATION_RETRY_ATTEMPTS = 3;
}
