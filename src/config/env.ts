import { normalizeExtension, normalizeLineEnding, parseConfigBoolean } from './normalize.ts';
import { createConfig } from './normalize.ts';
import type { ToolkitConfig } from './types.ts';

export interface EnvSource {
  readonly [key: string]: string | undefined;
}

export const ENV_KEYS = Object.freeze({
  rootDir: 'BKUMY_CORPUS_ROOT',
  extension: 'BKUMY_CORPUS_EXT',
  validateSourceUrls: 'BKUMY_VALIDATE_URLS',
  lineEnding: 'BKUMY_LINE_ENDING',
});

/** Derive configuration from environment variables without mutating defaults. */
export function configFromEnv(env: EnvSource = process.env): ToolkitConfig {
  const rootDir = env[ENV_KEYS.rootDir]?.trim();
  const extensionRaw = env[ENV_KEYS.extension]?.trim();
  const validateRaw = env[ENV_KEYS.validateSourceUrls]?.trim();
  const lineEndingRaw = env[ENV_KEYS.lineEnding]?.trim();

  return createConfig({
    corpus: {
      ...(rootDir ? { rootDir } : {}),
      ...(extensionRaw ? { extension: normalizeExtension(extensionRaw, ENV_KEYS.extension) } : {}),
      validateSourceUrls: validateRaw === undefined
        ? undefined
        : parseConfigBoolean(validateRaw, ENV_KEYS.validateSourceUrls),
    },
    document: {
      ...(lineEndingRaw
        ? { lineEnding: normalizeLineEnding(lineEndingRaw, ENV_KEYS.lineEnding) }
        : {}),
    },
  });
}
