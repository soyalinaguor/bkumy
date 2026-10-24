import { configFromEnv, type EnvSource } from './env.ts';
import { normalizeConfig } from './normalize.ts';
import type { ToolkitConfig } from './types.ts';

export interface ResolveConfigOptions {
  /** Environment source to read; defaults to process.env. */
  readonly env?: EnvSource;
  /** Explicit config overrides, applied last and validated. */
  readonly overrides?: Partial<ToolkitConfig>;
  /** Set to false to ignore environment variables entirely. */
  readonly useEnv?: boolean;
}

/**
 * Unified configuration entrypoint: defaults -> environment -> explicit
 * overrides. Every layer is normalized so callers always receive a valid,
 * frozen ToolkitConfig.
 */
export function resolveConfig(options: ResolveConfigOptions = {}): ToolkitConfig {
  const envConfig = options.useEnv === false
    ? undefined
    : configFromEnv(options.env ?? process.env);
  return normalizeConfig({
    document: {
      ...envConfig?.document,
      ...options.overrides?.document,
    },
    corpus: {
      ...envConfig?.corpus,
      ...options.overrides?.corpus,
    },
  });
}
