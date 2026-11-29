import { IsInt, Min } from 'class-validator';
import { EnvInt } from './env-parsers';

/** Intake job runner, replay and the derived-stop engine. */
export class IntakeConfig {
  @EnvInt()
  @IsInt()
  @Min(1)
  INTAKE_LEASE_SECONDS = 60;

  @EnvInt()
  @IsInt()
  @Min(1)
  INTAKE_READ_TIMEOUT_MS = 120_000;

  @EnvInt()
  @IsInt()
  @Min(1)
  INTAKE_MAX_RETRIES = 10;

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
}
