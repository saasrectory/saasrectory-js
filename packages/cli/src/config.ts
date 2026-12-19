import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export type Env = Record<string, string | undefined>;

/** The file `login` writes: $XDG_CONFIG_HOME/saasrectory/config.json, else ~/.config (or %APPDATA% on Windows). */
export function configFile(env: Env): string {
  const base = env.XDG_CONFIG_HOME || (process.platform === 'win32' && env.APPDATA) || join(homedir(), '.config');
  return join(base, 'saasrectory', 'config.json');
}

/** The key to use and where it came from. The environment wins, so a CI job or an agent never depends on a file. */
export function loadKey(env: Env): { key: string; source: 'env' | 'file' } | null {
  if (env.SAASRECTORY_API_KEY) return { key: env.SAASRECTORY_API_KEY, source: 'env' };
  try {
    const key = (JSON.parse(readFileSync(configFile(env), 'utf8')) as { api_key?: unknown }).api_key;
    return typeof key === 'string' && key ? { key, source: 'file' } : null;
  } catch { return null; }
}

/** Stores the key so that only this user can read it. */
export function saveKey(env: Env, key: string): string {
  const file = configFile(env);
  mkdirSync(join(file, '..'), { recursive: true, mode: 0o700 });
  writeFileSync(file, `${JSON.stringify({ api_key: key }, null, 2)}\n`, { mode: 0o600 });
  chmodSync(file, 0o600); // the mode above only applies when the file is new
  return file;
}

/** True when there was a stored key to remove. */
export function deleteKey(env: Env): boolean {
  const had = loadKey({ ...env, SAASRECTORY_API_KEY: undefined }) !== null;
  rmSync(configFile(env), { force: true });
  return had;
}
