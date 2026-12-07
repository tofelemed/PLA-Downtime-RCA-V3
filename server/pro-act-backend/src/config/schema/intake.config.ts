import { IsBoolean, IsInt, Min } from 'class-validator';
import { EnvBoolean, EnvInt } from './env-parsers';

/** Intake job runner, replay, the derived-stop engine and the legacy intake switch. */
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

  /** attempts of a normaliser on a transient database failure (deadlock, lost connection) before it is quarantined */
  @EnvInt()
  @IsInt()
  @Min(1)
  NORMALIZATION_RETRY_ATTEMPTS = 3;

  /**
   * PI Web API, external reports (CSV import), attribute mappings and the five legacy MQTT profile kinds (P3
   * decision 13). Off: the MQTT gateway is the only OT source; the code stays until Phase 8 deletes it.
   */
  @EnvBoolean()
  @IsBoolean()
  LEGACY_INTAKE_ENABLED = false;
}
