import { normalizeExtension, normalizeLineEnding, parseConfigBoolean } from './normalize.ts';
import { createConfig } from './defaults.ts';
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

function parseBoolean(raw: string, key: string): boolean {
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
  if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  throw new InvalidInputError(`环境变量 ${key} 必须是布尔值，收到: ${raw}`);
}

/** Derive configuration from environment variables without mutating defaults. */
export function configFromEnv(env: EnvSource = process.env): ToolkitConfig {
  const rootDir = env[ENV_KEYS.rootDir]?.trim();
  const extension = env[ENV_KEYS.extension]?.trim();
  const validateRaw = env[ENV_KEYS.validateSourceUrls]?.trim();
  const lineEnding = env[ENV_KEYS.lineEnding]?.trim();

  if (extension !== undefined && !extension.startsWith('.')) {
    throw new InvalidInputError(`环境变量 ${ENV_KEYS.extension} 必须以 "." 开头: ${extension}`);
  }
  if (lineEnding !== undefined && lineEnding !== 'crlf' && lineEnding !== 'lf') {
    throw new InvalidInputError(`环境变量 ${ENV_KEYS.lineEnding} 只能是 crlf 或 lf: ${lineEnding}`);
  }

  return createConfig({
    corpus: {
      ...(rootDir ? { rootDir } : {}),
      ...(extension ? { extension } : {}),
      validateSourceUrls: validateRaw === undefined
        ? true
        : parseBoolean(validateRaw, ENV_KEYS.validateSourceUrls),
    },
    document: {
      ...(lineEnding ? { lineEnding: lineEnding === 'crlf' ? '\r\n' : '\n' } : {}),
    },
  });
}
