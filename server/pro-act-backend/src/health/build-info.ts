import { AppConfig, appConfig } from '../config/app-config';

/** Release identity baked into the image (`APP_VERSION`, `GIT_COMMIT` build args, TF-PREP-001 §4.4). */
export interface BuildInfo {
  version: string;
  commit: string;
}

export function buildInfo(
  config: Pick<AppConfig, 'APP_VERSION' | 'GIT_COMMIT'> = appConfig(),
): BuildInfo {
  return { version: config.APP_VERSION, commit: config.GIT_COMMIT };
}
